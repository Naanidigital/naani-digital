import React, { useEffect, useMemo, useState } from "react";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { useToast } from "@/hooks/use-toast";
import { LEAD_STATUS_OPTIONS } from "@/components/crm/leads/leadConstants";
import {
  CRM_TEMPLATE_CATEGORIES,
  evaluateCampaignAudience,
  extractTemplateVariables,
  renderTemplatePreviewSafe,
  type CampaignAudienceFilterInput,
  type CampaignLeadCandidate,
} from "@/lib/whatsappCampaignEngine";
import {
  fetchAudienceContextPhase7b,
  fetchTemplatesPhase7b,
  saveCampaignPhase7b,
  transitionCampaignPhase7b,
  type Phase7bCampaignRecord,
  type Phase7bProjectOption,
  type Phase7bStaffOption,
  type Phase7bTemplateRecord,
} from "@/lib/whatsappCampaignPhase7bService";
import { Button } from "@/components/ui/button";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  Eye,
  Filter,
  Loader2,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";

interface CampaignWorkflowWizardPhase7bProps {
  initialTemplate?: Phase7bTemplateRecord | null;
  initialCampaign?: Phase7bCampaignRecord | null;
  onSaved?: (campaign: Phase7bCampaignRecord) => void;
  onCancel?: () => void;
}

const STEPS = [
  { id: 1, title: "1. Campaign Details" },
  { id: 2, title: "2. Audience Selection" },
  { id: 3, title: "3. Template Selection" },
  { id: 4, title: "4. Campaign Review" },
  { id: 5, title: "5. Save & Approval" },
];

const OBJECTIVES = [
  { id: "project_launch", label: "Property Launch / New Phase" },
  { id: "open_house", label: "Site Visit / Open House" },
  { id: "price_alert", label: "Price Update / Offer" },
  { id: "lead_reengagement", label: "Customer Re-engagement" },
  { id: "event_invitation", label: "VIP Event Invitation" },
  { id: "general_promotional", label: "General Information" },
];

export const CampaignWorkflowWizardPhase7b: React.FC<CampaignWorkflowWizardPhase7bProps> = ({
  initialTemplate,
  initialCampaign,
  onSaved,
  onCancel,
}) => {
  const { user, role } = useCrmAuth();
  const { toast } = useToast();
  const isAdmin = role === "admin";
  const isAgent = role === "agent";

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  // Loaded Context
  const [templates, setTemplates] = useState<Phase7bTemplateRecord[]>([]);
  const [leads, setLeads] = useState<CampaignLeadCandidate[]>([]);
  const [suppressedPhones, setSuppressedPhones] = useState<string[]>([]);
  const [staff, setStaff] = useState<Phase7bStaffOption[]>([]);
  const [projects, setProjects] = useState<Phase7bProjectOption[]>([]);

  // Step 1: Details
  const [campaignId, setCampaignId] = useState<string | null>(initialCampaign?.id || null);
  const [name, setName] = useState(initialCampaign?.name || "");
  const [description, setDescription] = useState(initialCampaign?.description || "");
  const [objective, setObjective] = useState(
    initialCampaign?.campaign_objective || initialCampaign?.campaign_type || "project_launch"
  );
  const [category, setCategory] = useState(
    initialCampaign?.campaign_category || CRM_TEMPLATE_CATEGORIES[0]
  );
  const [ownerId, setOwnerId] = useState<string>(
    initialCampaign?.owner_id || user?.id || ""
  );

  // Step 2: Audience Filters
  const [filters, setFilters] = useState<CampaignAudienceFilterInput>(
    initialCampaign?.audience_filters || { optInFilter: "all" }
  );

  // Step 3: Template & Variables
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    initialTemplate?.id || initialCampaign?.template_id || ""
  );
  const [staticFallbacks, setStaticFallbacks] = useState<Record<string, string>>({});
  const [excludeMissingVars, setExcludeMissingVars] = useState<boolean>(true);

  // Step 5: Optional Schedule timestamp
  const [scheduleDateTime, setScheduleDateTime] = useState<string>("");

  const setFiltersSafe = setFilters;
  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([fetchTemplatesPhase7b(), fetchAudienceContextPhase7b()])
      .then(([tmplList, ctx]) => {
        if (!active) return;
        const usable = tmplList.filter((t) => t.internal_status !== "archived");
        setTemplates(usable);
        setLeads(ctx.leads);
        setSuppressedPhones(ctx.suppressedPhones);
        setStaff(ctx.staff);
        setProjects(ctx.projects);
        setSelectedTemplateId((prev) => prev || usable[0]?.id || "");
        setOwnerId((prev) => prev || user?.id || "");
      })
      .catch((err) => {
        if (!active) return;
        toast({
          title: "Error loading campaign context",
          description: err instanceof Error ? err.message : "Failed to load leads/templates.",
          variant: "destructive",
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id, toast]);
  void setFiltersSafe;

  useEffect(() => {
    if (initialTemplate?.id) {
      setSelectedTemplateId(initialTemplate.id);
    }
  }, [initialTemplate?.id]);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) || templates[0] || null,
    [templates, selectedTemplateId]
  );

  const requiredVariables = useMemo(() => {
    if (!selectedTemplate) return [];
    return extractTemplateVariables(
      selectedTemplate.header_type === "TEXT" ? selectedTemplate.header_content : "",
      selectedTemplate.body_text
    );
  }, [selectedTemplate]);

  const evaluation = useMemo(
    () =>
      evaluateCampaignAudience({
        leads,
        suppressedPhones,
        filters,
        requiredVariables,
        excludeMissingVariables: excludeMissingVars,
        customStaticFallbacks: staticFallbacks,
        callerRole: role,
        callerUserId: user?.id,
      }),
    [leads, suppressedPhones, filters, requiredVariables, excludeMissingVars, staticFallbacks, role, user?.id]
  );

  const samplePreview = useMemo(() => {
    if (!selectedTemplate) return null;
    const firstEligible = evaluation.eligibleRecipients[0];
    const sampleVars: Record<string, string> = {};
    if (firstEligible) {
      Object.assign(sampleVars, firstEligible.variables);
    }
    Object.assign(sampleVars, staticFallbacks);
    return renderTemplatePreviewSafe(selectedTemplate, sampleVars);
  }, [selectedTemplate, evaluation.eligibleRecipients, staticFallbacks]);

  const availableLocations = useMemo(() => {
    const set = new Set<string>();
    for (const l of leads) {
      if (l.preferred_location) set.add(l.preferred_location);
      for (const pl of l.preferred_locations || []) set.add(pl);
    }
    return Array.from(set).sort();
  }, [leads]);

  const toggleMulti = (
    key: "leadStatuses" | "leadSources" | "locations" | "bhkTypes" | "propertyTypes" | "interestedProjectIds" | "assignedAgentIds",
    val: string
  ) => {
    setFilters((prev) => {
      const cur = prev[key] || [];
      return {
        ...prev,
        [key]: cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val],
      };
    });
  };

  const persistDraftAndSnapshot = async (): Promise<Phase7bCampaignRecord> => {
    if (!name.trim()) throw new Error("Campaign name is required.");
    if (!selectedTemplate) throw new Error("Select an active/draft template first.");

    const mappings = requiredVariables.map((token) => ({
      token,
      fallback: staticFallbacks[token] || "",
    }));

    const res = await saveCampaignPhase7b({
      campaignId,
      name: name.trim(),
      description,
      objective,
      category,
      templateId: selectedTemplate.id,
      ownerId: isAgent ? user?.id : ownerId || user?.id,
      projectId: filters.interestedProjectIds?.[0] || null,
      audienceFilters: filters,
      variableMappings: mappings,
      excludeMissingVariables: excludeMissingVars,
      evaluation,
    });
    setCampaignId(res.campaign.id);
    return res.campaign;
  };

  const handleSaveAction = async (
    action: "draft" | "submit_for_approval" | "approve" | "schedule"
  ) => {
    setSubmitting(true);
    try {
      const saved = await persistDraftAndSnapshot();
      let finalCamp = saved;

      if (action === "submit_for_approval") {
        const tRes = await transitionCampaignPhase7b({
          campaignId: saved.id,
          action: "submit_for_approval",
          notes: "Submitted from Phase 7B Campaign Builder",
        });
        finalCamp = tRes.campaign;
      } else if (action === "approve") {
        const tRes = await transitionCampaignPhase7b({
          campaignId: saved.id,
          action: "approve",
          notes: "Approved by CRM Administrator",
        });
        finalCamp = tRes.campaign;
      } else if (action === "schedule") {
        if (!scheduleDateTime) {
          throw new Error("Choose a future schedule date and time.");
        }
        const iso = new Date(scheduleDateTime).toISOString();
        const tRes = await transitionCampaignPhase7b({
          campaignId: saved.id,
          action: "schedule",
          scheduledAtIso: iso,
          notes: "Schedule record saved (execution disabled on staging)",
        });
        finalCamp = tRes.campaign;
      }

      toast({
        title: `Campaign saved (${finalCamp.status.replace(/_/g, " ")})`,
        description: `Eligible recipients snapshot: ${evaluation.breakdown.eligible}, Excluded: ${evaluation.breakdown.excluded_total}. No messages sent.`,
      });
      onSaved?.(finalCamp);
    } catch (err: unknown) {
      toast({
        title: "Campaign action failed",
        description: err instanceof Error ? err.message : "Could not save campaign.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelDraft = async () => {
    setConfirmCancelOpen(false);
    if (!campaignId) {
      onCancel?.();
      return;
    }
    setSubmitting(true);
    try {
      const res = await transitionCampaignPhase7b({
        campaignId,
        action: "cancel",
        notes: "Draft cancelled by staff",
      });
      toast({ title: "Draft cancelled" });
      onSaved?.(res.campaign);
    } catch (err: unknown) {
      toast({
        title: "Cancel failed",
        description: err instanceof Error ? err.message : "Error cancelling draft.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 bg-slate-900 border border-slate-800 rounded-2xl text-center text-xs text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-amber-400" />
        Loading leads, requirements, templates, and suppressions...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Execution Gate Banner */}
      <div className="bg-amber-950/30 border border-amber-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs">
          <Ban className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-mono font-bold text-amber-300 uppercase">
              STAGING — CAMPAIGN EXECUTION DISABLED
            </span>
            <p className="text-slate-300 mt-0.5">
              Phase 7B prepares audience snapshots, approvals, and schedule records only. Live Meta sending and scheduled worker dispatch are strictly blocked server-side.
            </p>
          </div>
        </div>
        {onCancel && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onCancel}
            className="border-slate-700 text-slate-300 text-xs shrink-0"
          >
            Back to Overview
          </Button>
        )}
      </div>

      {/* Stepper */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 overflow-x-auto">
        <div className="grid grid-cols-5 gap-2 min-w-[640px]">
          {STEPS.map((s) => {
            const active = step === s.id;
            const done = step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`p-2.5 rounded-xl text-left text-xs font-semibold border transition-all flex items-center gap-2 ${
                  active
                    ? "bg-amber-500/15 border-amber-500/50 text-amber-300"
                    : done
                    ? "bg-emerald-950/20 border-emerald-500/30 text-emerald-300"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                {done ? <Check className="w-3.5 h-3.5 shrink-0" /> : null}
                <span className="truncate">{s.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* STEP 1: Campaign Details */}
      {step === 1 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
          <h3 className="text-base font-bold text-slate-100">Step 1 — Campaign Details</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Campaign Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Kokapet Q4 Villa Showcase"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Campaign Category</label>
              <select
                aria-label="Campaign category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
              >
                {CRM_TEMPLATE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Campaign Objective</label>
              <select
                aria-label="Campaign objective"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
              >
                {OBJECTIVES.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Internal Owner</label>
              <select
                aria-label="Internal campaign owner"
                value={ownerId}
                disabled={isAgent}
                onChange={(e) => setOwnerId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 disabled:opacity-60"
              >
                {staff.map((s) => (
                  <option key={s.user_id} value={s.user_id}>
                    {s.full_name} ({s.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Campaign Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Internal notes describing target segment, offer, and campaign goal..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
            />
          </div>
        </div>
      )}

      {/* STEP 2: Audience Selection */}
      {step === 2 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <Filter className="w-4 h-4 text-amber-400" />
                Step 2 — CRM Lead Audience Selection
              </h3>
              <p className="text-slate-400">
                Missing WhatsApp opt-in is never treated as consent. Suppressed numbers are always excluded.
              </p>
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px]">
              <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-200">
                Matching: <strong>{evaluation.breakdown.total_matching}</strong>
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-emerald-300">
                Eligible: <strong>{evaluation.breakdown.eligible}</strong>
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-rose-950/30 border border-rose-500/30 text-rose-300">
                Excluded: <strong>{evaluation.breakdown.excluded_total}</strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-slate-400 mb-1">Search Leads</label>
              <input
                type="text"
                value={filters.searchQuery || ""}
                onChange={(e) => setFilters((p) => ({ ...p, searchQuery: e.target.value }))}
                placeholder="Name, phone, location..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Opt-In Status</label>
              <select
                aria-label="Filter by WhatsApp opt-in status"
                value={filters.optInFilter || "all"}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    optInFilter: e.target.value as "all" | "opted_in_only" | "missing_opt_in",
                  }))
                }
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100"
              >
                <option value="all">All Leads</option>
                <option value="opted_in_only">Explicit Opt-In Only</option>
                <option value="missing_opt_in">Missing Opt-In</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Location</label>
              <select
                aria-label="Filter by location"
                value={filters.locations?.[0] || ""}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    locations: e.target.value ? [e.target.value] : [],
                  }))
                }
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100"
              >
                <option value="">All Locations</option>
                {availableLocations.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Interested Project</label>
              <select
                aria-label="Filter by interested project"
                value={filters.interestedProjectIds?.[0] || ""}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    interestedProjectIds: e.target.value ? [e.target.value] : [],
                  }))
                }
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100"
              >
                <option value="">All Projects</option>
                {projects.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Property Type</label>
              <select
                aria-label="Filter by property type"
                value={filters.propertyTypes?.[0] || ""}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    propertyTypes: e.target.value ? [e.target.value] : [],
                  }))
                }
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100"
              >
                <option value="">Any Type</option>
                <option value="Apartment">Apartment</option>
                <option value="Villa">Villa</option>
                <option value="Plot">Plot</option>
                <option value="Independent House">Independent House</option>
                <option value="Commercial">Commercial</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">BHK Configuration</label>
              <select
                aria-label="Filter by BHK"
                value={filters.bhkTypes?.[0] || ""}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    bhkTypes: e.target.value ? [e.target.value] : [],
                  }))
                }
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100"
              >
                <option value="">Any BHK</option>
                <option value="2 BHK">2 BHK</option>
                <option value="3 BHK">3 BHK</option>
                <option value="4 BHK">4 BHK</option>
                <option value="4+ BHK">4+ BHK</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Min Budget (INR)</label>
              <input
                type="number"
                value={filters.budgetMinInr ?? ""}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    budgetMinInr: e.target.value ? Number(e.target.value) : null,
                  }))
                }
                placeholder="e.g. 15000000"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100"
              />
            </div>

            {!isAgent && (
              <div>
                <label className="block text-slate-400 mb-1">Assigned Agent</label>
                <select
                  aria-label="Filter by assigned agent"
                  value={filters.assignedAgentIds?.[0] || ""}
                  onChange={(e) =>
                    setFilters((p) => ({
                      ...p,
                      assignedAgentIds: e.target.value ? [e.target.value] : [],
                    }))
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100"
                >
                  <option value="">All Owners</option>
                  {staff.map((s) => (
                    <option key={s.user_id} value={s.user_id}>
                      {s.full_name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Lead Statuses chips */}
          <div>
            <span className="block text-slate-400 mb-1.5">Lead Status Filter</span>
            <div className="flex flex-wrap gap-1.5">
              {LEAD_STATUS_OPTIONS.map((st) => {
                const selected = filters.leadStatuses?.includes(st.value);
                return (
                  <button
                    key={st.value}
                    type="button"
                    onClick={() => toggleMulti("leadStatuses", st.value)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] transition-colors ${
                      selected
                        ? "bg-amber-500/20 border-amber-500/50 text-amber-300 font-semibold"
                        : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: Template Selection & Variable Mapping */}
      {step === 3 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
          <h3 className="text-base font-bold text-slate-100">
            Step 3 — Template Selection &amp; Variable Mapping
          </h3>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                {templates.map((t) => {
                  const sel = selectedTemplate?.id === t.id;
                  return (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTemplateId(t.id)}
                      className={`p-3 rounded-xl border cursor-pointer space-y-1 ${
                        sel
                          ? "bg-amber-500/10 border-amber-500 text-slate-100"
                          : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono font-bold truncate">{t.template_name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 shrink-0">
                          {t.meta_approval_status === "approved" ? "Approved" : "Not verified"}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {t.crm_category} · {t.language} · v{t.current_version}
                      </div>
                      <p className="text-[11px] text-slate-400 line-clamp-2">{t.body_text}</p>
                    </div>
                  );
                })}
              </div>

              {requiredVariables.length > 0 && (
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-200">
                      Required Variable Fallback Values
                    </span>
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={excludeMissingVars}
                        onChange={(e) => setExcludeMissingVars(e.target.checked)}
                      />
                      Exclude recipients missing required variables
                    </label>
                  </div>

                  {requiredVariables.map((tok) => (
                    <div key={tok} className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-amber-300 w-36 shrink-0">
                        {tok}
                      </span>
                      <input
                        type="text"
                        value={staticFallbacks[tok] || ""}
                        onChange={(e) =>
                          setStaticFallbacks((prev) => ({ ...prev, [tok]: e.target.value }))
                        }
                        placeholder="Optional fallback when CRM field empty"
                        className="flex-1 bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-slate-100"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="font-bold text-slate-200 flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-emerald-400" /> Message Preview
              </div>
              {selectedTemplate && samplePreview ? (
                <>
                  <div className="bg-[#1f2c34] rounded-xl p-3 space-y-1.5 text-slate-100">
                    {selectedTemplate.header_type === "TEXT" && samplePreview.renderedHeader && (
                      <div className="font-bold">{samplePreview.renderedHeader}</div>
                    )}
                    <div className="whitespace-pre-line">{samplePreview.renderedBody}</div>
                    {samplePreview.renderedFooter && (
                      <div className="text-[10px] text-slate-400">{samplePreview.renderedFooter}</div>
                    )}
                  </div>
                  {samplePreview.missingVariables.length > 0 && (
                    <div className="p-2.5 rounded-lg bg-amber-950/40 border border-amber-500/30 text-[11px] text-amber-200">
                      Unresolved on sample lead: {samplePreview.missingVariables.join(", ")}
                    </div>
                  )}
                  <div className="text-[11px] text-slate-400">
                    Recipients missing variables: <strong>{evaluation.breakdown.missing_variables}</strong>
                  </div>
                </>
              ) : (
                <div className="text-slate-500">Select a template to preview.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: Campaign Review & Exclusions */}
      {step === 4 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
          <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-400" />
            Step 4 — Campaign Review &amp; Recipient Safety Audit
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <span className="text-[10px] text-slate-400 block">Total Matching</span>
              <span className="text-lg font-bold text-slate-100">
                {evaluation.breakdown.total_matching}
              </span>
            </div>
            <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-xl p-3">
              <span className="text-[10px] text-emerald-300 block">Eligible Recipients</span>
              <span className="text-lg font-bold text-emerald-300">
                {evaluation.breakdown.eligible}
              </span>
            </div>
            <div className="bg-amber-950/30 border border-amber-500/30 rounded-xl p-3">
              <span className="text-[10px] text-amber-300 block">Missing Opt-In</span>
              <span className="text-lg font-bold text-amber-300">
                {evaluation.breakdown.missing_opt_in}
              </span>
            </div>
            <div className="bg-rose-950/30 border border-rose-500/30 rounded-xl p-3">
              <span className="text-[10px] text-rose-300 block">Suppressed / Opted Out</span>
              <span className="text-lg font-bold text-rose-300">
                {evaluation.breakdown.suppressed + evaluation.breakdown.opted_out}
              </span>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <span className="text-[10px] text-slate-400 block">Duplicate Phones</span>
              <span className="text-lg font-bold text-slate-200">
                {evaluation.breakdown.duplicate_phone}
              </span>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <span className="text-[10px] text-slate-400 block">Invalid Phones</span>
              <span className="text-lg font-bold text-slate-200">
                {evaluation.breakdown.invalid_phone}
              </span>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <span className="text-[10px] text-slate-400 block">Missing Variables</span>
              <span className="text-lg font-bold text-slate-200">
                {evaluation.breakdown.missing_variables}
              </span>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <span className="text-[10px] text-slate-400 block">Total Excluded</span>
              <span className="text-lg font-bold text-rose-300">
                {evaluation.breakdown.excluded_total}
              </span>
            </div>
          </div>

          {evaluation.excludedRecipients.length > 0 && (
            <div className="border border-slate-800 rounded-xl overflow-hidden">
              <div className="bg-slate-950 px-3 py-2 text-[11px] font-bold text-slate-300">
                Excluded Leads Breakdown (Snapshot Preview)
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-800">
                {evaluation.excludedRecipients.slice(0, 20).map((ex, i) => (
                  <div key={`${ex.crm_lead_id}-${i}`} className="px-3 py-2 flex items-center justify-between gap-3">
                    <div>
                      <span className="font-semibold text-slate-200">{ex.customer_name}</span>
                      <span className="ml-2 font-mono text-[10px] text-slate-500">
                        {ex.normalized_phone || "No valid phone"}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                      {ex.reason}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 5: Save & Approval Workflow */}
      {step === 5 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
          <h3 className="text-base font-bold text-slate-100">
            Step 5 — Save, Approval &amp; Schedule (No Sending)
          </h3>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
            <div>
              <strong>Campaign:</strong> {name || "Untitled"} ({category})
            </div>
            <div>
              <strong>Template:</strong>{" "}
              <code className="text-amber-300">{selectedTemplate?.template_name || "None"}</code> (
              {selectedTemplate?.meta_approval_status === "approved"
                ? "Meta Approved"
                : "Meta Approval: Not verified"}
              )
            </div>
            <div>
              <strong>Audience Snapshot:</strong> {evaluation.breakdown.eligible} eligible /{" "}
              {evaluation.breakdown.excluded_total} excluded
            </div>
          </div>

          {isAdmin && (
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <label className="block font-semibold text-slate-300">
                Optional Schedule Timestamp (Saves schedule record ONLY — execution remains disabled)
              </label>
              <input
                type="datetime-local"
                value={scheduleDateTime}
                onChange={(e) => setScheduleDateTime(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Button
              type="button"
              size="sm"
              disabled={submitting || !name.trim() || !selectedTemplate}
              onClick={() => void handleSaveAction("draft")}
              className="bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs"
            >
              <Save className="w-3.5 h-3.5 mr-1.5" />
              Save as Draft
            </Button>

            <Button
              type="button"
              size="sm"
              disabled={submitting || !name.trim() || !selectedTemplate}
              onClick={() => void handleSaveAction("submit_for_approval")}
              className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs"
            >
              <Send className="w-3.5 h-3.5 mr-1.5" />
              Submit for Internal Approval
            </Button>

            {isAdmin && (
              <>
                <Button
                  type="button"
                  size="sm"
                  disabled={submitting || !name.trim() || !selectedTemplate}
                  onClick={() => void handleSaveAction("approve")}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                >
                  <ShieldCheck className="w-3.5 h-3.5 mr-1.5" />
                  Approve Campaign
                </Button>

                <Button
                  type="button"
                  size="sm"
                  disabled={submitting || !name.trim() || !selectedTemplate || !scheduleDateTime}
                  onClick={() => void handleSaveAction("schedule")}
                  className="bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs"
                >
                  <Calendar className="w-3.5 h-3.5 mr-1.5" />
                  Schedule (Save Only — No Send)
                </Button>
              </>
            )}

            <Button
              type="button"
              size="sm"
              disabled
              title="STAGING — CAMPAIGN EXECUTION DISABLED"
              className="bg-rose-950/50 text-rose-300/60 border border-rose-500/30 text-xs cursor-not-allowed"
            >
              <Ban className="w-3.5 h-3.5 mr-1.5" />
              Send Now Disabled (Staging Gate)
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={submitting}
              onClick={() => setConfirmCancelOpen(true)}
              className="border-slate-700 text-slate-400 hover:text-rose-300 text-xs ml-auto"
            >
              Cancel Draft
            </Button>
          </div>
        </div>
      )}

      {/* Footer Navigation */}
      <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl p-4">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={step === 1}
          onClick={() => setStep((s) => Math.max(1, s - 1))}
          className="border-slate-700 text-slate-300 text-xs"
        >
          <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Previous
        </Button>

        <Button
          type="button"
          size="sm"
          disabled={step === 5 || (step === 1 && !name.trim())}
          onClick={() => setStep((s) => Math.min(5, s + 1))}
          className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs"
        >
          Next <ArrowRight className="w-3.5 h-3.5 ml-1" />
        </Button>
      </div>

      {confirmCancelOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 max-w-sm w-full space-y-3 text-xs">
            <h4 className="text-sm font-bold text-slate-100">Cancel Campaign Draft?</h4>
            <p className="text-slate-400">
              {campaignId
                ? "This marks the draft campaign as cancelled in the audit log."
                : "Discard unsaved campaign details and return to overview?"}
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setConfirmCancelOpen(false)}
                className="border-slate-700 text-slate-300"
              >
                Keep Editing
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => void handleCancelDraft()}
                className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
              >
                Confirm Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
