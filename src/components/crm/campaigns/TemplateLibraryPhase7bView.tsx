import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  CRM_TEMPLATE_CATEGORIES,
  SUPPORTED_TEMPLATE_VARIABLES,
  renderTemplatePreviewSafe,
  validateInternalTemplateDraft,
  type CrmTemplateCategory,
  type MetaTemplateCategory,
  type Phase7bTemplateButton,
  type Phase7bVariableDefinition,
  type TemplateHeaderType,
  type TemplateInternalStatus,
} from "@/lib/whatsappCampaignEngine";
import {
  archiveTemplatePhase7b,
  duplicateTemplatePhase7b,
  fetchTemplatesPhase7b,
  fetchTemplateVersionsPhase7b,
  saveTemplateVersionedPhase7b,
  type Phase7bTemplateRecord,
  type Phase7bTemplateVersionRecord,
} from "@/lib/whatsappCampaignPhase7bService";
import { Button } from "@/components/ui/button";
import {
  Archive,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  FileText,
  History,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

interface TemplateLibraryPhase7bViewProps {
  onSelectForCampaign?: (template: Phase7bTemplateRecord) => void;
}

const DEFAULT_SAMPLE_MAP: Record<string, string> = SUPPORTED_TEMPLATE_VARIABLES.reduce(
  (acc, v) => {
    acc[v.token] = v.sampleValue;
    acc[v.key] = v.sampleValue;
    return acc;
  },
  {
    "1": "Ananya Rao",
    "2": "The Cascades Neopolis",
    "3": "Kokapet, Hyderabad",
    "4": "₹2.5 Cr",
  } as Record<string, string>
);

function getMetaBadge(status: string) {
  switch (status) {
    case "approved":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3 h-3" /> Meta Verified: Approved
        </span>
      );
    case "pending":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
          Meta Status: Pending
        </span>
      );
    case "rejected":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200">
          Meta Status: Rejected
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-amber-800 border border-amber-200">
          <ShieldAlert className="w-3 h-3" /> Meta Approval: Not verified
        </span>
      );
  }
}

function getInternalBadge(status: TemplateInternalStatus) {
  if (status === "active") {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
        Active
      </span>
    );
  }
  if (status === "archived") {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-[#64748B] border border-[#E2E8F0]">
        Archived
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200 text-[#172033] border border-slate-300">
      Draft
    </span>
  );
}

export const TemplateLibraryPhase7bView: React.FC<TemplateLibraryPhase7bViewProps> = ({
  onSelectForCampaign,
}) => {
  const { role } = useCrmAuth();
  const { toast } = useToast();
  const isAdmin = role === "admin";
  const canAuthor = role === "admin" || role === "moderator";

  const [templates, setTemplates] = useState<Phase7bTemplateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<Phase7bTemplateRecord | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [internalStatusFilter, setInternalStatusFilter] = useState("ALL");
  const [metaFilter, setMetaFilter] = useState("ALL");

  // Version History Drawer
  const [versions, setVersions] = useState<Phase7bTemplateVersionRecord[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);

  // Editor Modal State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formCrmCat, setFormCrmCat] = useState<CrmTemplateCategory>("Property Launch");
  const [formMetaCat, setFormMetaCat] = useState<MetaTemplateCategory>("MARKETING");
  const [formLang, setFormLang] = useState("en");
  const [formInternalStatus, setFormInternalStatus] = useState<TemplateInternalStatus>("draft");
  const [formHeaderType, setFormHeaderType] = useState<TemplateHeaderType>("NONE");
  const [formHeaderContent, setFormHeaderContent] = useState("");
  const [formBody, setFormBody] = useState("");
  const [formFooter, setFormFooter] = useState("");
  const [formButtons, setFormButtons] = useState<Phase7bTemplateButton[]>([]);
  const [formChangeSummary, setFormChangeSummary] = useState("");
  const [customSamples, setCustomSamples] = useState<Record<string, string>>(DEFAULT_SAMPLE_MAP);
  const [saving, setSaving] = useState(false);
  const [confirmArchiveTarget, setConfirmArchiveTarget] = useState<Phase7bTemplateRecord | null>(null);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await fetchTemplatesPhase7b();
      setTemplates(list);
      setSelectedTemplate((prev) => {
        if (prev) {
          return list.find((t) => t.id === prev.id) || list[0] || null;
        }
        return list[0] || null;
      });
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : "Failed loading WhatsApp templates.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  useEffect(() => {
    if (!selectedTemplate) {
      setVersions([]);
      return;
    }
    let active = true;
    setVersionsLoading(true);
    fetchTemplateVersionsPhase7b(selectedTemplate.id)
      .then((v) => {
        if (active) setVersions(v);
      })
      .catch(() => {
        if (active) setVersions([]);
      })
      .finally(() => {
        if (active) setVersionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedTemplate]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return templates.filter((t) => {
      if (categoryFilter !== "ALL" && t.crm_category !== categoryFilter) return false;
      if (internalStatusFilter !== "ALL" && t.internal_status !== internalStatusFilter) return false;
      if (metaFilter !== "ALL" && t.meta_approval_status !== metaFilter) return false;
      if (q) {
        const hay = `${t.template_name} ${t.description || ""} ${t.body_text} ${t.crm_category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [templates, searchQuery, categoryFilter, internalStatusFilter, metaFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setFormName("");
    setFormDesc("");
    setFormCrmCat("Property Launch");
    setFormMetaCat("MARKETING");
    setFormLang("en");
    setFormInternalStatus("draft");
    setFormHeaderType("TEXT");
    setFormHeaderContent("Exclusive Preview: {{project_name}}");
    setFormBody(
      "Hi {{customer_name}}, explore {{property_type}} residences at {{project_name}} in {{location}} starting around {{budget}}. Reply to schedule a visit with {{agent_name}} ({{agent_phone}})."
    );
    setFormFooter("Naani Projects • Hyderabad");
    setFormButtons([{ type: "QUICK_REPLY", text: "Book Site Visit" }]);
    setFormChangeSummary("Initial draft creation");
    setEditorOpen(true);
  };

  const openEditModal = (t: Phase7bTemplateRecord) => {
    setEditingId(t.id);
    setFormName(t.template_name);
    setFormDesc(t.description || "");
    setFormCrmCat(t.crm_category);
    setFormMetaCat(t.category);
    setFormLang(t.language);
    setFormInternalStatus(t.internal_status === "archived" ? "draft" : t.internal_status);
    setFormHeaderType(t.header_type);
    setFormHeaderContent(t.header_content || "");
    setFormBody(t.body_text || "");
    setFormFooter(t.footer_text || "");
    setFormButtons(t.buttons_config || []);
    setFormChangeSummary(`Updated to v${t.current_version + 1}`);
    const nextSamples = { ...DEFAULT_SAMPLE_MAP };
    for (const def of t.variable_definitions || []) {
      if (def.sample_value) nextSamples[def.token] = def.sample_value;
    }
    setCustomSamples(nextSamples);
    setEditorOpen(true);
  };

  const liveValidation = useMemo(() => {
    const varDefs: Phase7bVariableDefinition[] = [];
    const tokens = validateInternalTemplateDraft({
      template_name: formName || "draft_preview",
      description: formDesc,
      crm_category: formCrmCat,
      category: formMetaCat,
      language: formLang,
      internal_status: formInternalStatus,
      meta_approval_status: "not_verified",
      header_type: formHeaderType,
      header_content: formHeaderContent,
      body_text: formBody,
      footer_text: formFooter,
      buttons_config: formButtons,
    }).extractedVariables;

    for (const tok of tokens) {
      const preset = SUPPORTED_TEMPLATE_VARIABLES.find((v) => v.token === tok);
      varDefs.push({
        token: tok,
        label: preset?.label || tok,
        required: true,
        sample_value: customSamples[tok] || preset?.sampleValue || "",
        crm_field: preset?.key,
      });
    }

    return {
      validation: validateInternalTemplateDraft({
        id: editingId || undefined,
        template_name: formName,
        description: formDesc,
        crm_category: formCrmCat,
        category: formMetaCat,
        language: formLang,
        internal_status: formInternalStatus,
        meta_approval_status: "not_verified",
        header_type: formHeaderType,
        header_content: formHeaderContent,
        body_text: formBody,
        footer_text: formFooter,
        buttons_config: formButtons,
        variable_definitions: varDefs,
      }),
      varDefs,
      preview: renderTemplatePreviewSafe(
        {
          header_type: formHeaderType,
          header_content: formHeaderContent,
          body_text: formBody,
          footer_text: formFooter,
          variable_definitions: varDefs,
        },
        customSamples
      ),
    };
  }, [
    editingId,
    formName,
    formDesc,
    formCrmCat,
    formMetaCat,
    formLang,
    formInternalStatus,
    formHeaderType,
    formHeaderContent,
    formBody,
    formFooter,
    formButtons,
    customSamples,
  ]);

  const handleSaveTemplate = async (targetStatus: TemplateInternalStatus) => {
    if (!canAuthor) return;
    if (!liveValidation.validation.valid) {
      toast({
        title: "Template validation failed",
        description: liveValidation.validation.errors[0],
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await saveTemplateVersionedPhase7b({
        templateId: editingId,
        templateName: formName,
        language: formLang,
        crmCategory: formCrmCat,
        category: formMetaCat,
        headerType: formHeaderType,
        headerContent: formHeaderContent,
        bodyText: formBody,
        footerText: formFooter,
        buttonsConfig: formButtons,
        variableDefinitions: liveValidation.varDefs,
        description: formDesc,
        internalStatus: targetStatus,
        changeSummary: formChangeSummary || undefined,
      });
      toast({
        title: editingId ? `Saved template v${res.versionNumber}` : "Template draft created",
        description: "Stored internally with Meta approval status kept as Not verified.",
      });
      setEditorOpen(false);
      await loadTemplates();
    } catch (err: unknown) {
      toast({
        title: "Unable to save template",
        description: err instanceof Error ? err.message : "Database error saving template.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async (t: Phase7bTemplateRecord) => {
    try {
      const dup = await duplicateTemplatePhase7b(t.id);
      toast({
        title: "Template duplicated",
        description: `Created draft "${dup.template_name}" (v1 · Not verified).`,
      });
      await loadTemplates();
    } catch (err: unknown) {
      toast({
        title: "Duplicate failed",
        description: err instanceof Error ? err.message : "Could not duplicate template.",
        variant: "destructive",
      });
    }
  };

  const handleArchiveConfirmed = async () => {
    if (!confirmArchiveTarget) return;
    try {
      await archiveTemplatePhase7b(confirmArchiveTarget.id);
      toast({
        title: "Template archived",
        description: `"${confirmArchiveTarget.template_name}" moved to archive.`,
      });
      setConfirmArchiveTarget(null);
      await loadTemplates();
    } catch (err: unknown) {
      toast({
        title: "Archive denied",
        description: err instanceof Error ? err.message : "Administrator role required.",
        variant: "destructive",
      });
    }
  };

  const selectedPreview = useMemo(() => {
    if (!selectedTemplate) return null;
    const sampleOverrides = { ...DEFAULT_SAMPLE_MAP };
    for (const def of selectedTemplate.variable_definitions || []) {
      if (def.sample_value) sampleOverrides[def.token] = def.sample_value;
    }
    return renderTemplatePreviewSafe(selectedTemplate, sampleOverrides);
  }, [selectedTemplate]);

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#172033] flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-amber-700" />
              WhatsApp Template Library &amp; Versioning
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Create, categorize, preview, duplicate, and version internal templates. Meta Cloud approval is tracked separately and defaults to <strong className="text-amber-800">Not verified</strong>.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void loadTemplates()}
              disabled={loading}
              className="border-[#E2E8F0] text-[#172033] hover:bg-slate-100 text-xs h-8"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>

            {canAuthor && (
              <Button
                type="button"
                size="sm"
                onClick={openCreateModal}
                className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs h-8 px-3"
              >
                <Plus className="w-4 h-4 mr-1" />
                Create Template
              </Button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#E2E8F0]">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#64748B]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, category, body..."
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-9 pr-3 py-2 text-xs text-[#172033] placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <select
            aria-label="Filter by CRM category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#172033] focus:outline-none focus:border-amber-500"
          >
            <option value="ALL">All Categories</option>
            {CRM_TEMPLATE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by internal status"
            value={internalStatusFilter}
            onChange={(e) => setInternalStatusFilter(e.target.value)}
            className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#172033] focus:outline-none focus:border-amber-500"
          >
            <option value="ALL">All Internal Statuses</option>
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </select>

          <select
            aria-label="Filter by Meta approval status"
            value={metaFilter}
            onChange={(e) => setMetaFilter(e.target.value)}
            className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#172033] focus:outline-none focus:border-amber-500"
          >
            <option value="ALL">All Meta Verification States</option>
            <option value="not_verified">Not verified</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {loadError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
          {loadError}
        </div>
      )}

      {/* Two-Pane Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left List */}
        <div className="lg:col-span-7 space-y-3">
          {loading ? (
            <div className="p-10 text-center text-xs text-[#64748B] bg-white border border-[#E2E8F0] rounded-2xl">
              <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-amber-700" />
              Loading template library...
            </div>
          ) : filteredTemplates.length === 0 ? (
            <div className="p-10 text-center bg-white border border-[#E2E8F0] rounded-2xl space-y-2">
              <FileText className="w-8 h-8 text-slate-600 mx-auto" />
              <div className="text-sm font-semibold text-slate-700">No matching templates</div>
              <p className="text-xs text-[#64748B]">
                Create a new WhatsApp template or clear active filters.
              </p>
            </div>
          ) : (
            filteredTemplates.map((t) => {
              const isSelected = selectedTemplate?.id === t.id;
              return (
                <div
                  key={t.id}
                  onClick={() => setSelectedTemplate(t)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-2.5 ${
                    isSelected
                      ? "bg-white border-amber-500/60 ring-1 ring-amber-500/30"
                      : "bg-white border-[#E2E8F0] hover:border-[#E2E8F0]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-sm text-[#172033]">
                          {t.template_name}
                        </span>
                        <span className="text-[10px] font-mono bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                          v{t.current_version}
                        </span>
                        {getInternalBadge(t.internal_status)}
                        {getMetaBadge(t.meta_approval_status)}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
                        <span className="text-amber-800 font-medium">{t.crm_category}</span>
                        <span>•</span>
                        <span>{t.language}</span>
                        <span>•</span>
                        <span>Used in {t.usage_count} campaign(s)</span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 line-clamp-2">{t.body_text}</p>

                  {t.description && (
                    <p className="text-[11px] text-[#64748B] italic">{t.description}</p>
                  )}

                  <div
                    className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between gap-2 flex-wrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {t.variable_placeholders.map((v) => (
                        <span
                          key={v}
                          className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0] text-amber-800"
                        >
                          {v}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {canAuthor && t.internal_status !== "archived" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditModal(t)}
                          className="h-7 px-2 text-[11px] text-slate-700 hover:text-amber-800"
                        >
                          <Edit3 className="w-3 h-3 mr-1" /> Edit
                        </Button>
                      )}
                      {canAuthor && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleDuplicate(t)}
                          className="h-7 px-2 text-[11px] text-slate-700 hover:text-sky-700"
                        >
                          <Copy className="w-3 h-3 mr-1" /> Duplicate
                        </Button>
                      )}
                      {isAdmin && t.internal_status !== "archived" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmArchiveTarget(t)}
                          className="h-7 px-2 text-[11px] text-[#64748B] hover:text-red-700"
                        >
                          <Archive className="w-3 h-3 mr-1" /> Archive
                        </Button>
                      )}
                      {onSelectForCampaign && t.internal_status !== "archived" && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => onSelectForCampaign(t)}
                          className="h-7 px-2.5 text-[11px] bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold"
                        >
                          Use Template <ArrowRight className="w-3 h-3 ml-1" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Preview & Version History */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-bold text-[#172033]">Safe Handset Preview</h3>
              </div>
              {selectedTemplate && getMetaBadge(selectedTemplate.meta_approval_status)}
            </div>

            {selectedTemplate && selectedPreview ? (
              <div className="space-y-3">
                <div className="bg-[#0b141a] rounded-2xl p-3 border-2 border-[#E2E8F0] space-y-2">
                  <div className="bg-[#1f2c34] rounded-xl p-3.5 space-y-2 text-[#172033]">
                    {selectedTemplate.header_type === "TEXT" && selectedPreview.renderedHeader && (
                      <div className="font-bold text-xs border-b border-[#E2E8F0] pb-1">
                        {selectedPreview.renderedHeader}
                      </div>
                    )}
                    <div className="text-xs whitespace-pre-line leading-relaxed text-[#172033]">
                      {selectedPreview.renderedBody}
                    </div>
                    {selectedPreview.renderedFooter && (
                      <div className="text-[10px] text-[#64748B] pt-1 border-t border-[#E2E8F0]">
                        {selectedPreview.renderedFooter}
                      </div>
                    )}
                  </div>

                  {selectedTemplate.buttons_config.length > 0 && (
                    <div className="space-y-1">
                      {selectedTemplate.buttons_config.map((b, i) => (
                        <div
                          key={i}
                          className="bg-[#1f2c34] py-1.5 px-3 rounded-lg text-center text-xs text-emerald-700 font-semibold border border-[#E2E8F0]"
                        >
                          {b.text}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {selectedPreview.missingVariables.length > 0 && (
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                    Missing preview sample(s): {selectedPreview.missingVariables.join(", ")}
                  </div>
                )}

                <div className="bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] p-3 text-xs space-y-1">
                  <div className="flex justify-between text-[#64748B]">
                    <span>Meta Template ID:</span>
                    <span className="font-mono text-[#172033]">
                      {selectedTemplate.meta_template_id || "Not assigned (Not verified)"}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#64748B]">
                    <span>Campaign Usage:</span>
                    <span className="font-mono text-[#172033]">
                      {selectedTemplate.usage_count} campaign(s)
                    </span>
                  </div>
                  <div className="flex justify-between text-[#64748B]">
                    <span>Current Version:</span>
                    <span className="font-mono text-[#172033]">
                      v{selectedTemplate.current_version}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-[#64748B] py-8 text-center">
                Select a template to preview.
              </div>
            )}
          </div>

          {/* Version History */}
          {selectedTemplate && (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase text-slate-700 flex items-center gap-1.5">
                  <History className="w-4 h-4 text-amber-700" />
                  Version History ({versions.length})
                </h3>
                {versionsLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-700" />}
              </div>

              {versions.length === 0 ? (
                <div className="text-xs text-[#64748B]">No saved versions yet.</div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {versions.map((v) => (
                    <div
                      key={v.id}
                      className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-amber-800">
                          v{v.version_number} · {v.internal_status}
                        </span>
                        <span className="text-[#64748B]">
                          {new Date(v.created_at).toLocaleString()}
                        </span>
                      </div>
                      {v.change_summary && (
                        <div className="text-slate-700">{v.change_summary}</div>
                      )}
                      <div className="text-[#64748B] line-clamp-1">{v.body_text}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Template Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-[#F8FAFC] backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl w-full max-w-4xl my-auto shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-700" />
                <h3 className="text-sm font-bold text-[#172033]">
                  {editingId ? "Edit Template (Creates New Version)" : "Create WhatsApp Template"}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close template editor"
                onClick={() => setEditorOpen(false)}
                className="text-[#64748B] hover:text-[#172033] p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 max-h-[75vh] overflow-y-auto">
              <div className="lg:col-span-7 space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      Template Name (snake_case) *
                    </label>
                    <input
                      type="text"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="kokapet_site_visit_invite"
                      className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033] font-mono focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Language</label>
                    <select
                      aria-label="Template language"
                      value={formLang}
                      onChange={(e) => setFormLang(e.target.value)}
                      className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033]"
                    >
                      <option value="en">English (en)</option>
                      <option value="en_US">English US (en_US)</option>
                      <option value="te">Telugu (te)</option>
                      <option value="hi">Hindi (hi)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">CRM Category</label>
                    <select
                      aria-label="CRM template category"
                      value={formCrmCat}
                      onChange={(e) => setFormCrmCat(e.target.value as CrmTemplateCategory)}
                      className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033]"
                    >
                      {CRM_TEMPLATE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      WhatsApp Meta Category
                    </label>
                    <select
                      aria-label="Meta template category"
                      value={formMetaCat}
                      onChange={(e) => setFormMetaCat(e.target.value as MetaTemplateCategory)}
                      className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033]"
                    >
                      <option value="MARKETING">MARKETING</option>
                      <option value="UTILITY">UTILITY</option>
                      <option value="AUTHENTICATION">AUTHENTICATION</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Internal Description
                  </label>
                  <input
                    type="text"
                    value={formDesc}
                    onChange={(e) => setFormDesc(e.target.value)}
                    placeholder="Used for Kokapet 3 BHK luxury follow-ups"
                    className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Header Type</label>
                    <select
                      aria-label="Header type"
                      value={formHeaderType}
                      onChange={(e) => setFormHeaderType(e.target.value as TemplateHeaderType)}
                      className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033]"
                    >
                      <option value="NONE">NONE</option>
                      <option value="TEXT">TEXT</option>
                      <option value="IMAGE">IMAGE</option>
                      <option value="DOCUMENT">DOCUMENT</option>
                      <option value="VIDEO">VIDEO</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-slate-700 font-semibold mb-1">
                      Header Content
                    </label>
                    <input
                      type="text"
                      value={formHeaderContent}
                      disabled={formHeaderType === "NONE"}
                      onChange={(e) => setFormHeaderContent(e.target.value)}
                      placeholder={formHeaderType === "TEXT" ? "Max 60 chars" : "Optional media note"}
                      className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033] disabled:opacity-40"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-700 font-semibold">Message Body *</label>
                    <span className="text-[10px] text-[#64748B]">{formBody.length}/1024</span>
                  </div>
                  <textarea
                    rows={4}
                    value={formBody}
                    onChange={(e) => setFormBody(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033] focus:outline-none focus:border-amber-500"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {SUPPORTED_TEMPLATE_VARIABLES.map((v) => (
                      <button
                        key={v.token}
                        type="button"
                        onClick={() => setFormBody((prev) => `${prev}${prev ? " " : ""}${v.token}`)}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 hover:bg-amber-50 text-amber-800 border border-[#E2E8F0]"
                      >
                        + {v.token}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Footer</label>
                    <input
                      type="text"
                      value={formFooter}
                      onChange={(e) => setFormFooter(e.target.value)}
                      placeholder="Naani Projects • Hyderabad"
                      className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033]"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Change Note</label>
                    <input
                      type="text"
                      value={formChangeSummary}
                      onChange={(e) => setFormChangeSummary(e.target.value)}
                      className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033]"
                    />
                  </div>
                </div>

                {/* CTA Buttons */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700">CTA Buttons</span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setFormButtons((prev) => [...prev, { type: "QUICK_REPLY", text: "Schedule Visit" }])
                        }
                        className="text-[10px] px-2 py-1 rounded bg-slate-100 text-[#172033] hover:bg-slate-200"
                      >
                        + Quick Reply
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFormButtons((prev) => [
                            ...prev,
                            { type: "URL", text: "View Project", url: "https://www.naani.in" },
                          ])
                        }
                        className="text-[10px] px-2 py-1 rounded bg-slate-100 text-[#172033] hover:bg-slate-200"
                      >
                        + URL
                      </button>
                    </div>
                  </div>
                  {formButtons.map((btn, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={btn.text}
                        onChange={(e) =>
                          setFormButtons((prev) =>
                            prev.map((item, idx) => (idx === i ? { ...item, text: e.target.value } : item))
                          )
                        }
                        className="flex-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded px-2.5 py-1.5 text-xs text-[#172033]"
                      />
                      <button
                        type="button"
                        aria-label="Remove button"
                        onClick={() => setFormButtons((prev) => prev.filter((_, idx) => idx !== i))}
                        className="text-red-600 hover:text-red-700 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Column: Live Validation & Preview */}
              <div className="lg:col-span-5 space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                  <div className="font-bold text-[#172033] flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-emerald-700" />
                    Live Safe Preview (No Message Sent)
                  </div>
                  <div className="bg-[#1f2c34] rounded-xl p-3 space-y-1.5 text-[#172033]">
                    {formHeaderType === "TEXT" && liveValidation.preview.renderedHeader && (
                      <div className="font-bold text-xs">{liveValidation.preview.renderedHeader}</div>
                    )}
                    <div className="whitespace-pre-line">{liveValidation.preview.renderedBody}</div>
                    {liveValidation.preview.renderedFooter && (
                      <div className="text-[10px] text-[#64748B]">{liveValidation.preview.renderedFooter}</div>
                    )}
                  </div>
                  <div className="text-[10px] text-amber-800">
                    Meta Approval Status: <strong>Not verified</strong> (managed separately from internal status).
                  </div>
                </div>

                {liveValidation.validation.errors.length > 0 && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 space-y-1">
                    <div className="font-bold">Validation Errors</div>
                    <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                      {liveValidation.validation.errors.map((e, i) => (
                        <li key={i}>{e}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {liveValidation.validation.extractedVariables.length > 0 && (
                  <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                    <div className="font-semibold text-slate-700">Sample Variable Values</div>
                    {liveValidation.validation.extractedVariables.map((tok) => (
                      <div key={tok} className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-amber-800 w-32 shrink-0 truncate">
                          {tok}
                        </span>
                        <input
                          type="text"
                          value={customSamples[tok] ?? ""}
                          onChange={(e) =>
                            setCustomSamples((prev) => ({ ...prev, [tok]: e.target.value }))
                          }
                          className="flex-1 bg-white border border-[#E2E8F0] rounded px-2 py-1 text-[11px] text-[#172033]"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditorOpen(false)}
                className="border-[#E2E8F0] text-slate-700 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saving || !liveValidation.validation.valid}
                onClick={() => void handleSaveTemplate("draft")}
                className="border-[#E2E8F0] text-[#172033] text-xs"
              >
                Save as Draft
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={saving || !liveValidation.validation.valid}
                onClick={() => void handleSaveTemplate("active")}
                className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
                Save &amp; Mark Internal Active
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Archive Confirmation Dialog */}
      {confirmArchiveTarget && (
        <div className="fixed inset-0 z-50 bg-[#F8FAFC] flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 max-w-md w-full space-y-3">
            <h4 className="text-sm font-bold text-[#172033]">Archive WhatsApp Template?</h4>
            <p className="text-xs text-[#64748B]">
              Archiving <code className="text-amber-800">{confirmArchiveTarget.template_name}</code> prevents selecting it for new campaigns while preserving version history and past campaign records.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setConfirmArchiveTarget(null)}
                className="border-[#E2E8F0] text-slate-700 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => void handleArchiveConfirmed()}
                className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                Confirm Archive
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
