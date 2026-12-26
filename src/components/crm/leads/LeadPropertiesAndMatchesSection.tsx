import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type {
  CrmLeadProperty,
  CrmLeadRequirement,
  CrmProjectCatalogItem,
  PropertyInterestLevel,
} from "@/types/crm";
import {
  addLeadProperty,
  removeLeadProperty,
  setPrimaryLeadProperty,
} from "@/lib/crmLeadsService";
import {
  formatBudgetRange,
  matchProjectsForRequirement,
} from "@/lib/propertyMatchingEngine";
import { crmPropertyUrl } from "@/lib/crmNavigation";
import { INTEREST_LEVEL_OPTIONS } from "./leadConstants";
import { Button } from "@/components/ui/button";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Loader2,
  Plus,
  Sparkles,
  Star,
  Trash2,
  XCircle,
} from "lucide-react";

interface LeadPropertiesAndMatchesSectionProps {
  leadId: string;
  requirement: CrmLeadRequirement | null;
  properties: CrmLeadProperty[];
  loadingProperties: boolean;
  projectsCatalog: CrmProjectCatalogItem[];
  onChanged: () => void;
}

export const LeadPropertiesAndMatchesSection: React.FC<LeadPropertiesAndMatchesSectionProps> = ({
  leadId,
  requirement,
  properties,
  loadingProperties,
  projectsCatalog,
  onChanged,
}) => {
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [interestLevel, setInterestLevel] = useState<PropertyInterestLevel>("medium");
  const [markPrimary, setMarkPrimary] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showMatches, setShowMatches] = useState(true);
  const [showNotMatching, setShowNotMatching] = useState(false);

  const associatedProjectIds = useMemo(
    () => new Set(properties.map((p) => p.project_id)),
    [properties]
  );

  const unassociatedProjects = useMemo(
    () => projectsCatalog.filter((p) => !associatedProjectIds.has(p.id)),
    [projectsCatalog, associatedProjectIds]
  );

  const matchResults = useMemo(
    () => matchProjectsForRequirement(requirement, projectsCatalog),
    [requirement, projectsCatalog]
  );

  const visibleMatches = useMemo(
    () =>
      matchResults.filter((m) => showNotMatching || m.tier !== "not_a_match"),
    [matchResults, showNotMatching]
  );

  const handleAddProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId) return;
    setErrorMsg(null);
    setAdding(true);
    try {
      await addLeadProperty(leadId, selectedProjectId, {
        isPrimary: markPrimary || properties.length === 0,
        interestLevel,
      });
      setSelectedProjectId("");
      setMarkPrimary(false);
      onChanged();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to associate property.");
    } finally {
      setAdding(false);
    }
  };

  const handleQuickAssociateMatch = async (projectId: string) => {
    setErrorMsg(null);
    setBusyId(projectId);
    try {
      await addLeadProperty(leadId, projectId, {
        isPrimary: properties.length === 0,
        interestLevel: "high",
      });
      onChanged();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to associate property.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSetPrimary = async (assocId: string) => {
    setErrorMsg(null);
    setBusyId(assocId);
    try {
      await setPrimaryLeadProperty(assocId);
      onChanged();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to set primary property.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (assocId: string) => {
    setErrorMsg(null);
    setBusyId(assocId);
    try {
      await removeLeadProperty(assocId);
      onChanged();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to remove property.");
    } finally {
      setBusyId(null);
    }
  };

  const tierBadgeClass = (tier: "strong" | "partial" | "not_a_match") =>
    tier === "strong"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : tier === "partial"
        ? "bg-amber-50 text-amber-800 border-amber-200"
        : "bg-slate-100 text-[#64748B] border-[#E2E8F0]";

  const criterionIcon = (status: "match" | "partial" | "mismatch" | "unknown") => {
    if (status === "match") return <CheckCircle2 className="w-3 h-3 text-emerald-700 shrink-0" />;
    if (status === "partial") return <AlertCircle className="w-3 h-3 text-amber-700 shrink-0" />;
    if (status === "mismatch") return <XCircle className="w-3 h-3 text-red-600 shrink-0" />;
    return <HelpCircle className="w-3 h-3 text-[#64748B] shrink-0" />;
  };

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      {/* A. Interested Properties (Multiple + Primary) */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-amber-700" />
            Interested Properties ({properties.length})
          </h4>
        </div>

        {loadingProperties ? (
          <div className="flex items-center gap-2 text-xs text-[#64748B] py-2">
            <Loader2 className="w-4 h-4 animate-spin text-amber-700" />
            Loading associated properties...
          </div>
        ) : properties.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            No properties linked yet. Associate primary or additional interested projects below.
          </p>
        ) : (
          <div className="space-y-2">
            {properties.map((assoc) => (
              <div
                key={assoc.id}
                className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link
                      to={crmPropertyUrl({
                        id: assoc.project?.id || assoc.project_id,
                        slug: assoc.project?.slug,
                        name: assoc.project?.name,
                      })}
                      className="text-xs font-semibold text-[#172033] hover:text-amber-700 hover:underline"
                    >
                      {assoc.project?.name || assoc.project_id}
                    </Link>
                    {assoc.is_primary && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                        <Star className="w-2.5 h-2.5 fill-amber-300" />
                        Primary
                      </span>
                    )}
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-700 capitalize">
                      {assoc.interest_level}
                    </span>
                    {(assoc.project?.publish_status === "draft" ||
                      assoc.project?.verified_inventory_available === false ||
                      assoc.project?.slug === "prestige-kompally") && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                        Verification Pending · No Confirmed Inventory
                      </span>
                    )}
                  </div>
                  {assoc.project && (
                    <div className="text-[11px] text-[#64748B] mt-0.5">
                      {[
                        assoc.project.location,
                        assoc.project.property_type,
                        formatBudgetRange(assoc.project.min_price_inr, assoc.project.max_price_inr) !== "—"
                          ? formatBudgetRange(assoc.project.min_price_inr, assoc.project.max_price_inr)
                          : assoc.project.price_range,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {!assoc.is_primary && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyId === assoc.id}
                      onClick={() => void handleSetPrimary(assoc.id)}
                      className="h-7 px-2 text-[11px] border-[#E2E8F0] bg-white text-[#172033] hover:bg-slate-100"
                    >
                      Set Primary
                    </Button>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${assoc.project?.name || "property"}`}
                    disabled={busyId === assoc.id}
                    onClick={() => void handleRemove(assoc.id)}
                    className="p-1.5 rounded-md text-[#64748B] hover:text-red-600 hover:bg-slate-100 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Add Property Form */}
        <form onSubmit={handleAddProperty} className="pt-2 border-t border-[#E2E8F0] space-y-2">
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              aria-label="Associate Property"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="flex-1 h-8 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033] outline-none focus:border-amber-500"
            >
              <option value="">
                {unassociatedProjects.length === 0
                  ? "All catalog projects associated"
                  : "Select project to associate..."}
              </option>
              {unassociatedProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.location ? `(${p.location})` : ""}
                </option>
              ))}
            </select>

            <select
              aria-label="Property Interest Level"
              value={interestLevel}
              onChange={(e) => setInterestLevel(e.target.value as PropertyInterestLevel)}
              className="h-8 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 text-xs text-[#172033] outline-none focus:border-amber-500"
            >
              {INTEREST_LEVEL_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>

            <Button
              type="submit"
              size="sm"
              disabled={!selectedProjectId || adding}
              className="h-8 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs"
            >
              {adding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5 mr-1" />}
              Add
            </Button>
          </div>
          <label className="inline-flex items-center gap-1.5 text-[11px] text-[#64748B] cursor-pointer">
            <input
              type="checkbox"
              checked={markPrimary}
              onChange={(e) => setMarkPrimary(e.target.checked)}
              className="rounded border-[#E2E8F0] bg-[#F8FAFC]"
            />
            Set as primary interested property
          </label>
        </form>
      </div>

      {/* B. Matching Properties Engine */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-white">
          <button
            type="button"
            onClick={() => setShowMatches((v) => !v)}
            className="flex items-center gap-2 text-left flex-1"
          >
            <Sparkles className="w-4 h-4 text-amber-700 shrink-0" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Matching Properties ({matchResults.filter((m) => m.tier !== "not_a_match").length} matches)
            </span>
            {showMatches ? (
              <ChevronUp className="w-4 h-4 text-[#64748B] ml-auto" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#64748B] ml-auto" />
            )}
          </button>
        </div>

        {showMatches && (
          <div className="p-4 border-t border-[#E2E8F0] space-y-3">
            {!requirement ? (
              <p className="text-xs text-[#64748B]">
                Save a Customer Requirement profile above to evaluate project matches using actual database attributes.
              </p>
            ) : projectsCatalog.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                No published projects are available in the catalog to match against.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                  <span>
                    Evaluated against {projectsCatalog.length} catalog project{projectsCatalog.length === 1 ? "" : "s"}. Missing fields are treated as unknown.
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNotMatching((v) => !v)}
                    className="text-amber-700 hover:text-amber-800 underline ml-2 shrink-0"
                  >
                    {showNotMatching ? "Hide non-matches" : "Show all"}
                  </button>
                </div>

                {visibleMatches.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-2">
                    No Strong or Partial matches found. Click <span className="text-amber-700">Show all</span> to inspect why projects did not match.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                    {visibleMatches.map((match) => {
                      const alreadyLinked = associatedProjectIds.has(match.project.id);
                      return (
                        <div
                          key={match.project.id}
                          className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Link
                                  to={crmPropertyUrl({
                                    id: match.project.id,
                                    slug: match.project.slug,
                                    name: match.project.name,
                                  })}
                                  className="text-xs font-semibold text-[#172033] hover:text-amber-700 hover:underline"
                                >
                                  {match.project.name}
                                </Link>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${tierBadgeClass(match.tier)}`}
                                >
                                  {match.tierLabel}
                                </span>
                                {match.unverifiedInventory && (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                                    Verification Pending · Advertised Only
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#64748B] mt-0.5">
                                {match.matchCount} matched · {match.partialCount} partial · {match.mismatchCount} mismatch · {match.unknownCount} unknown
                              </div>
                              {match.inventoryNote && (
                                <div className="text-[11px] text-amber-700 mt-0.5">
                                  {match.inventoryNote}
                                </div>
                              )}
                            </div>

                            {alreadyLinked ? (
                              <span className="text-[11px] text-emerald-700 font-medium shrink-0">
                                Associated
                              </span>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={busyId === match.project.id}
                                onClick={() => void handleQuickAssociateMatch(match.project.id)}
                                className="h-7 px-2 text-[11px] border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-50 shrink-0"
                              >
                                Associate
                              </Button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 gap-1 pt-1 border-t border-[#E2E8F0]">
                            {match.criteria.map((c) => (
                              <div
                                key={c.key}
                                className="flex items-start gap-1.5 text-[11px]"
                              >
                                <span className="mt-0.5">{criterionIcon(c.status)}</span>
                                <span className="text-[#64748B] font-medium min-w-[88px] shrink-0">
                                  {c.label}:
                                </span>
                                <span
                                  className={
                                    c.status === "unknown"
                                      ? "text-[#64748B] italic"
                                      : c.status === "mismatch"
                                        ? "text-red-700"
                                        : "text-slate-700"
                                  }
                                >
                                  {c.reason}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
