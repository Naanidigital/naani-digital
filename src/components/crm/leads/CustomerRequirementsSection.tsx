import React, { useCallback, useEffect, useState } from "react";
import type {
  BuyingTimeline,
  CrmLeadRequirement,
  CrmProjectCatalogItem,
  FundingPreference,
  PossessionRequirement,
  PropertyTypePreference,
  RequirementType,
} from "@/types/crm";
import { upsertLeadRequirement } from "@/lib/crmLeadsService";
import { formatBudgetRange, formatSizeRange } from "@/lib/propertyMatchingEngine";
import {
  BUYING_TIMELINE_OPTIONS,
  FUNDING_PREFERENCE_OPTIONS,
  POSSESSION_REQUIREMENT_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  REQUIREMENT_TYPE_OPTIONS,
  formatDisplayDateTime,
} from "./leadConstants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  ChevronDown,
  ChevronUp,
  Edit3,
  Loader2,
  MapPin,
  Plus,
  SlidersHorizontal,
  X,
} from "lucide-react";

interface CustomerRequirementsSectionProps {
  leadId: string;
  leadPropertyType?: string | null;
  requirement: CrmLeadRequirement | null;
  loading: boolean;
  projectsCatalog: CrmProjectCatalogItem[];
  onSaved: (saved: CrmLeadRequirement) => void;
}

const BHK_CHOICES = [1, 2, 3, 4, 5];

export const CustomerRequirementsSection: React.FC<CustomerRequirementsSectionProps> = ({
  leadId,
  leadPropertyType,
  requirement,
  loading,
  projectsCatalog,
  onSaved,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [requirementType, setRequirementType] = useState<string>("");
  const [propertyType, setPropertyType] = useState<string>("");
  const [bhkConfigs, setBhkConfigs] = useState<number[]>([]);
  const [budgetMinLakhs, setBudgetMinLakhs] = useState<string>("");
  const [budgetMaxLakhs, setBudgetMaxLakhs] = useState<string>("");
  const [locations, setLocations] = useState<string[]>([]);
  const [locationInput, setLocationInput] = useState("");
  const [builders, setBuilders] = useState<string[]>([]);
  const [builderInput, setBuilderInput] = useState("");
  const [preferredProjectId, setPreferredProjectId] = useState("");
  const [preferredProjectName, setPreferredProjectName] = useState("");
  const [buyingTimeline, setBuyingTimeline] = useState("");
  const [fundingPreference, setFundingPreference] = useState("");
  const [possessionRequirement, setPossessionRequirement] = useState("");
  const [sizeMinSqft, setSizeMinSqft] = useState("");
  const [sizeMaxSqft, setSizeMaxSqft] = useState("");
  const [additionalReq, setAdditionalReq] = useState("");

  const syncFormFromRecord = useCallback((rec: CrmLeadRequirement | null) => {
    setRequirementType(rec?.requirement_type ?? "");
    setPropertyType(rec?.property_type ?? leadPropertyType ?? "");
    setBhkConfigs(rec?.bhk_configs ?? []);
    setBudgetMinLakhs(rec?.budget_min_inr != null ? String(rec.budget_min_inr / 100000) : "");
    setBudgetMaxLakhs(rec?.budget_max_inr != null ? String(rec.budget_max_inr / 100000) : "");
    setLocations(rec?.preferred_locations ?? []);
    setLocationInput("");
    setBuilders(rec?.preferred_builders ?? []);
    setBuilderInput("");
    setPreferredProjectId(rec?.preferred_project_id ?? "");
    setPreferredProjectName(rec?.preferred_project_name ?? "");
    setBuyingTimeline(rec?.buying_timeline ?? "");
    setFundingPreference(rec?.funding_preference ?? "");
    setPossessionRequirement(rec?.possession_requirement ?? "");
    setSizeMinSqft(rec?.size_min_sqft != null ? String(rec.size_min_sqft) : "");
    setSizeMaxSqft(rec?.size_max_sqft != null ? String(rec.size_max_sqft) : "");
    setAdditionalReq(rec?.additional_requirements ?? "");
  }, [leadPropertyType]);

  useEffect(() => {
    setEditing(false);
    setErrorMsg(null);
    syncFormFromRecord(requirement);
  }, [leadId, requirement, syncFormFromRecord]);

  const toggleBhk = (bhk: number) => {
    setBhkConfigs((prev) =>
      prev.includes(bhk) ? prev.filter((item) => item !== bhk) : [...prev, bhk].sort((a, b) => a - b)
    );
  };

  const addLocationTag = () => {
    const parts = locationInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setLocations((prev) => Array.from(new Set([...prev, ...parts])));
    setLocationInput("");
  };

  const addBuilderTag = () => {
    const parts = builderInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setBuilders((prev) => Array.from(new Set([...prev, ...parts])));
    setBuilderInput("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const minInr = budgetMinLakhs.trim() ? Math.round(Number(budgetMinLakhs) * 100000) : null;
    const maxInr = budgetMaxLakhs.trim() ? Math.round(Number(budgetMaxLakhs) * 100000) : null;
    const minSqft = sizeMinSqft.trim() ? Math.round(Number(sizeMinSqft)) : null;
    const maxSqft = sizeMaxSqft.trim() ? Math.round(Number(sizeMaxSqft)) : null;

    if ((minInr !== null && !Number.isFinite(minInr)) || (maxInr !== null && !Number.isFinite(maxInr))) {
      setErrorMsg("Enter valid numeric budget values (in Lakhs).");
      return;
    }
    if (minInr !== null && maxInr !== null && minInr > maxInr) {
      setErrorMsg("Minimum budget cannot exceed maximum budget.");
      return;
    }
    if (minSqft !== null && maxSqft !== null && minSqft > maxSqft) {
      setErrorMsg("Minimum size cannot exceed maximum size.");
      return;
    }

    // Flush pending tag text automatically on save
    const finalLocations = Array.from(
      new Set([
        ...locations,
        ...locationInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      ])
    );
    const finalBuilders = Array.from(
      new Set([
        ...builders,
        ...builderInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      ])
    );

    setSaving(true);
    try {
      const saved = await upsertLeadRequirement(leadId, {
        requirement_type: (requirementType || null) as RequirementType | null,
        property_type: (propertyType || null) as PropertyTypePreference | null,
        bhk_configs: bhkConfigs,
        budget_min_inr: minInr,
        budget_max_inr: maxInr,
        preferred_locations: finalLocations,
        preferred_builders: finalBuilders,
        preferred_project_id: preferredProjectId || null,
        preferred_project_name: preferredProjectName.trim() || null,
        buying_timeline: (buyingTimeline || null) as BuyingTimeline | null,
        funding_preference: (fundingPreference || null) as FundingPreference | null,
        possession_requirement: (possessionRequirement || null) as PossessionRequirement | null,
        size_min_sqft: minSqft,
        size_max_sqft: maxSqft,
        additional_requirements: additionalReq.trim() || null,
      });
      setEditing(false);
      onSaved(saved);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save customer requirements.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-white">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2 text-left flex-1 min-w-0"
        >
          <SlidersHorizontal className="w-4 h-4 text-amber-700 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-700 flex items-center gap-2">
              Customer Requirements
              {requirement && (
                <span className="text-[10px] font-normal normal-case px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  Configured
                </span>
              )}
            </div>
            {requirement && (
              <div className="text-[11px] text-[#64748B] truncate mt-0.5">
                {[
                  requirement.requirement_type?.toUpperCase(),
                  requirement.property_type?.replace(/_/g, " "),
                  requirement.bhk_configs?.length ? `${requirement.bhk_configs.join("/")} BHK` : null,
                  formatBudgetRange(requirement.budget_min_inr, requirement.budget_max_inr) !== "—"
                    ? formatBudgetRange(requirement.budget_min_inr, requirement.budget_max_inr)
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Partial requirement profile"}
              </div>
            )}
          </div>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-[#64748B] ml-auto shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#64748B] ml-auto shrink-0" />
          )}
        </button>

        {!editing && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setExpanded(true);
              setEditing(true);
            }}
            className="ml-2 h-7 px-2.5 text-xs border-[#E2E8F0] bg-[#F8FAFC] text-[#172033] hover:bg-slate-100"
          >
            <Edit3 className="w-3 h-3 mr-1" />
            {requirement ? "Edit" : "Add"}
          </Button>
        )}
      </div>

      {expanded && (
        <div className="p-4 border-t border-[#E2E8F0] space-y-3">
          {loading ? (
            <div className="flex items-center gap-2 text-xs text-[#64748B] py-3">
              <Loader2 className="w-4 h-4 animate-spin text-amber-700" />
              Loading requirement profile...
            </div>
          ) : editing ? (
            <form onSubmit={handleSave} className="space-y-3">
              {errorMsg && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[#64748B] block mb-1">Requirement Type</label>
                  <select
                    aria-label="Requirement Type"
                    value={requirementType}
                    onChange={(e) => setRequirementType(e.target.value)}
                    className="w-full h-8 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033] outline-none focus:border-amber-500"
                  >
                    <option value="">Not specified</option>
                    {REQUIREMENT_TYPE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-[#64748B] block mb-1">Property Type</label>
                  <select
                    aria-label="Property Type"
                    value={propertyType}
                    onChange={(e) => setPropertyType(e.target.value)}
                    className="w-full h-8 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033] outline-none focus:border-amber-500"
                  >
                    <option value="">Not specified</option>
                    {PROPERTY_TYPE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-[#64748B] block mb-1">
                    Min Budget (₹ Lakhs)
                  </label>
                  <Input
                    aria-label="Min Budget Lakhs"
                    type="number"
                    min="0"
                    step="0.5"
                    value={budgetMinLakhs}
                    onChange={(e) => setBudgetMinLakhs(e.target.value)}
                    placeholder="e.g. 120 (= 1.2 Cr)"
                    className="h-8 text-xs bg-[#F8FAFC] border-[#E2E8F0] text-[#172033]"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-[#64748B] block mb-1">
                    Max Budget (₹ Lakhs)
                  </label>
                  <Input
                    aria-label="Max Budget Lakhs"
                    type="number"
                    min="0"
                    step="0.5"
                    value={budgetMaxLakhs}
                    onChange={(e) => setBudgetMaxLakhs(e.target.value)}
                    placeholder="e.g. 250 (= 2.5 Cr)"
                    className="h-8 text-xs bg-[#F8FAFC] border-[#E2E8F0] text-[#172033]"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-[#64748B] block mb-1">Buying Timeline</label>
                  <select
                    aria-label="Buying Timeline"
                    value={buyingTimeline}
                    onChange={(e) => setBuyingTimeline(e.target.value)}
                    className="w-full h-8 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033] outline-none focus:border-amber-500"
                  >
                    <option value="">Not specified</option>
                    {BUYING_TIMELINE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-[#64748B] block mb-1">Funding Preference</label>
                  <select
                    aria-label="Funding Preference"
                    value={fundingPreference}
                    onChange={(e) => setFundingPreference(e.target.value)}
                    className="w-full h-8 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033] outline-none focus:border-amber-500"
                  >
                    <option value="">Not specified</option>
                    {FUNDING_PREFERENCE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-[#64748B] block mb-1">
                    Possession Requirement
                  </label>
                  <select
                    aria-label="Possession Requirement"
                    value={possessionRequirement}
                    onChange={(e) => setPossessionRequirement(e.target.value)}
                    className="w-full h-8 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033] outline-none focus:border-amber-500"
                  >
                    <option value="">Not specified</option>
                    {POSSESSION_REQUIREMENT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-[#64748B] block mb-1">
                    Preferred Project (Optional)
                  </label>
                  <select
                    aria-label="Preferred Project"
                    value={preferredProjectId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setPreferredProjectId(id);
                      const proj = projectsCatalog.find((p) => p.id === id);
                      if (proj) setPreferredProjectName(proj.name);
                    }}
                    className="w-full h-8 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033] outline-none focus:border-amber-500"
                  >
                    <option value="">None / Any Project</option>
                    {projectsCatalog.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-[#64748B] block mb-1">Min Size (sq.ft)</label>
                  <Input
                    aria-label="Min Size Sqft"
                    type="number"
                    min="1"
                    value={sizeMinSqft}
                    onChange={(e) => setSizeMinSqft(e.target.value)}
                    placeholder="e.g. 1600"
                    className="h-8 text-xs bg-[#F8FAFC] border-[#E2E8F0] text-[#172033]"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-[#64748B] block mb-1">Max Size (sq.ft)</label>
                  <Input
                    aria-label="Max Size Sqft"
                    type="number"
                    min="1"
                    value={sizeMaxSqft}
                    onChange={(e) => setSizeMaxSqft(e.target.value)}
                    placeholder="e.g. 2400"
                    className="h-8 text-xs bg-[#F8FAFC] border-[#E2E8F0] text-[#172033]"
                  />
                </div>
              </div>

              {/* BHK Multi-select */}
              <div>
                <label className="text-[11px] text-[#64748B] block mb-1.5">
                  BHK Configuration
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {BHK_CHOICES.map((bhk) => {
                    const active = bhkConfigs.includes(bhk);
                    return (
                      <button
                        key={bhk}
                        type="button"
                        onClick={() => toggleBhk(bhk)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                          active
                            ? "bg-amber-500 text-slate-950 border-amber-500 font-semibold"
                            : "bg-[#F8FAFC] text-slate-700 border-[#E2E8F0] hover:bg-slate-100"
                        }`}
                      >
                        {bhk === 5 ? "5+ BHK" : `${bhk} BHK`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Multiple Preferred Locations */}
              <div>
                <label className="text-[11px] text-[#64748B] block mb-1">
                  Preferred Locations (multiple)
                </label>
                <div className="flex gap-1.5">
                  <Input
                    aria-label="Add Preferred Location"
                    value={locationInput}
                    onChange={(e) => setLocationInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addLocationTag();
                      }
                    }}
                    placeholder="e.g. Kokapet, Neopolis, Kondapur"
                    className="h-8 text-xs bg-[#F8FAFC] border-[#E2E8F0] text-[#172033]"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={addLocationTag}
                    className="h-8 px-2.5 border-[#E2E8F0] bg-[#F8FAFC] text-[#172033]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </Button>
                </div>
                {locations.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {locations.map((loc) => (
                      <span
                        key={loc}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-[#172033] text-[11px] border border-[#E2E8F0]"
                      >
                        <MapPin className="w-3 h-3 text-amber-700" />
                        {loc}
                        <button
                          type="button"
                          onClick={() => setLocations((prev) => prev.filter((l) => l !== loc))}
                          className="text-[#64748B] hover:text-[#172033]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Preferred Builders */}
              <div>
                <label className="text-[11px] text-[#64748B] block mb-1">
                  Preferred Builders (optional)
                </label>
                <div className="flex gap-1.5">
                  <Input
                    aria-label="Add Preferred Builder"
                    value={builderInput}
                    onChange={(e) => setBuilderInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addBuilderTag();
                      }
                    }}
                    placeholder="e.g. My Home, Aparna, Vasavi"
                    className="h-8 text-xs bg-[#F8FAFC] border-[#E2E8F0] text-[#172033]"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={addBuilderTag}
                    className="h-8 px-2.5 border-[#E2E8F0] bg-[#F8FAFC] text-[#172033]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </Button>
                </div>
                {builders.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {builders.map((b) => (
                      <span
                        key={b}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-[#172033] text-[11px] border border-[#E2E8F0]"
                      >
                        {b}
                        <button
                          type="button"
                          onClick={() => setBuilders((prev) => prev.filter((x) => x !== b))}
                          className="text-[#64748B] hover:text-[#172033]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="text-[11px] text-[#64748B] block mb-1">
                  Additional Customer Requirements
                </label>
                <Textarea
                  rows={2}
                  value={additionalReq}
                  onChange={(e) => setAdditionalReq(e.target.value)}
                  placeholder="Vastu east-facing, corner unit, high floor preference..."
                  className="bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={saving}
                  onClick={() => {
                    syncFormFromRecord(requirement);
                    setErrorMsg(null);
                    setEditing(false);
                  }}
                  className="h-8 border-[#E2E8F0] text-slate-700 hover:bg-slate-100 text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={saving}
                  className="h-8 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
                  Save Requirements
                </Button>
              </div>
            </form>
          ) : requirement ? (
            <div className="space-y-3">
              {/* Requirement Summary Badges */}
              <div className="flex flex-wrap gap-1.5">
                {requirement.requirement_type && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200 capitalize">
                    {requirement.requirement_type}
                  </span>
                )}
                {requirement.property_type && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 capitalize">
                    {requirement.property_type.replace(/_/g, " ")}
                  </span>
                )}
                {requirement.bhk_configs?.length > 0 && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-purple-50 text-purple-800 border border-purple-200">
                    {requirement.bhk_configs.map((b) => (b === 5 ? "5+" : b)).join(", ")} BHK
                  </span>
                )}
                {(requirement.budget_min_inr != null || requirement.budget_max_inr != null) && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {formatBudgetRange(requirement.budget_min_inr, requirement.budget_max_inr)}
                  </span>
                )}
                {requirement.funding_preference && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] bg-slate-100 text-[#172033] border border-[#E2E8F0] capitalize">
                    {requirement.funding_preference.replace(/_/g, " ")}
                  </span>
                )}
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                <div>
                  <dt className="text-[#64748B]">Preferred Locations</dt>
                  <dd className="text-[#172033] mt-0.5">
                    {requirement.preferred_locations?.length > 0
                      ? requirement.preferred_locations.join(", ")
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Buying Timeline</dt>
                  <dd className="text-[#172033] mt-0.5 capitalize">
                    {requirement.buying_timeline?.replace(/_/g, " ") || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Possession</dt>
                  <dd className="text-[#172033] mt-0.5 capitalize">
                    {requirement.possession_requirement?.replace(/_/g, " ") || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Size Range</dt>
                  <dd className="text-[#172033] mt-0.5">
                    {formatSizeRange(requirement.size_min_sqft, requirement.size_max_sqft)}
                  </dd>
                </div>
                {requirement.preferred_builders?.length > 0 && (
                  <div>
                    <dt className="text-[#64748B]">Preferred Builders</dt>
                    <dd className="text-[#172033] mt-0.5">
                      {requirement.preferred_builders.join(", ")}
                    </dd>
                  </div>
                )}
                {requirement.preferred_project_name && (
                  <div>
                    <dt className="text-[#64748B]">Preferred Project</dt>
                    <dd className="text-[#172033] mt-0.5">
                      {requirement.preferred_project_name}
                    </dd>
                  </div>
                )}
              </dl>

              {requirement.additional_requirements && (
                <div className="text-xs text-slate-700 bg-[#F8FAFC] p-2.5 rounded-lg border border-[#E2E8F0]">
                  {requirement.additional_requirements}
                </div>
              )}

              <div className="text-[11px] text-[#64748B]">
                Requirements updated: {formatDisplayDateTime(requirement.updated_at)}
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#64748B] py-2">
              No structured requirement profile captured yet. Click <span className="text-amber-700 font-medium">Add</span> to record budget, BHK, locations, timeline, and funding preferences.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
