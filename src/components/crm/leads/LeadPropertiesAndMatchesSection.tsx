import React, { useMemo, useState } from "react";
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
      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
      : tier === "partial"
        ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
        : "bg-slate-800 text-slate-400 border-slate-700";

  const criterionIcon = (status: "match" | "partial" | "mismatch" | "unknown") => {
    if (status === "match") return <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />;
    if (status === "partial") return <AlertCircle className="w-3 h-3 text-amber-400 shrink-0" />;
    if (status === "mismatch") return <XCircle className="w-3 h-3 text-rose-400 shrink-0" />;
    return <HelpCircle className="w-3 h-3 text-slate-500 shrink-0" />;
  };

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {/* A. Interested Properties (Multiple + Primary) */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-amber-400" />
            Interested Properties ({properties.length})
          </h4>
        </div>

        {loadingProperties ? (
          <div className="flex items-center gap-2 text-xs text-slate-400 py-2">
            <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
            Loading associated properties...
          </div>
        ) : properties.length === 0 ? (
          <p className="text-xs text-slate-500">
            No properties linked yet. Associate primary or additional interested projects below.
          </p>
        ) : (
          <div className="space-y-2">
            {properties.map((assoc) => (
              <div
                key={assoc.id}
                className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-slate-950/70 border border-slate-800"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-100">
                      {assoc.project?.name || assoc.project_id}
                    </span>
                    {assoc.is_primary && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        <Star className="w-2.5 h-2.5 fill-amber-300" />
                        Primary
                      </span>
                    )}
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300 capitalize">
                      {assoc.interest_level}
                    </span>
                  </div>
                  {assoc.project && (
                    <div className="text-[11px] text-slate-400 mt-0.5">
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
                      className="h-7 px-2 text-[11px] border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                    >
                      Set Primary
                    </Button>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${assoc.project?.name || "property"}`}
                    disabled={busyId === assoc.id}
                    onClick={() => void handleRemove(assoc.id)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Add Property Form */}
        <form onSubmit={handleAddProperty} className="pt-2 border-t border-slate-800/80 space-y-2">
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              aria-label="Associate Property"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="flex-1 h-8 rounded-md border border-slate-800 bg-slate-950 px-2.5 text-xs text-slate-100 outline-none focus:border-amber-500"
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
              className="h-8 rounded-md border border-slate-800 bg-slate-950 px-2 text-xs text-slate-100 outline-none focus:border-amber-500"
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
          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={markPrimary}
              onChange={(e) => setMarkPrimary(e.target.checked)}
              className="rounded border-slate-700 bg-slate-950"
            />
            Set as primary interested property
          </label>
        </form>
      </div>

      {/* B. Matching Properties Engine */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-slate-900/90">
          <button
            type="button"
            onClick={() => setShowMatches((v) => !v)}
            className="flex items-center gap-2 text-left flex-1"
          >
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Matching Properties ({matchResults.filter((m) => m.tier !== "not_a_match").length} matches)
            </span>
            {showMatches ? (
              <ChevronUp className="w-4 h-4 text-slate-500 ml-auto" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500 ml-auto" />
            )}
          </button>
        </div>

        {showMatches && (
          <div className="p-4 border-t border-slate-800/80 space-y-3">
            {!requirement ? (
              <p className="text-xs text-slate-400">
                Save a Customer Requirement profile above to evaluate project matches using actual database attributes.
              </p>
            ) : projectsCatalog.length === 0 ? (
              <p className="text-xs text-slate-400">
                No published projects are available in the catalog to match against.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    Evaluated against {projectsCatalog.length} catalog project{projectsCatalog.length === 1 ? "" : "s"}. Missing fields are treated as unknown.
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNotMatching((v) => !v)}
                    className="text-amber-400 hover:text-amber-300 underline ml-2 shrink-0"
                  >
                    {showNotMatching ? "Hide non-matches" : "Show all"}
                  </button>
                </div>

                {visibleMatches.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">
                    No Strong or Partial matches found. Click <span className="text-amber-400">Show all</span> to inspect why projects did not match.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                    {visibleMatches.map((match) => {
                      const alreadyLinked = associatedProjectIds.has(match.project.id);
                      return (
                        <div
                          key={match.project.id}
                          className="p-3 rounded-lg bg-slate-950/75 border border-slate-800 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-semibold text-slate-100">
                                  {match.project.name}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${tierBadgeClass(match.tier)}`}
                                >
                                  {match.tierLabel}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {match.matchCount} matched · {match.partialCount} partial · {match.mismatchCount} mismatch · {match.unknownCount} unknown
                              </div>
                            </div>

                            {alreadyLinked ? (
                              <span className="text-[11px] text-emerald-400 font-medium shrink-0">
                                Associated
                              </span>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={busyId === match.project.id}
                                onClick={() => void handleQuickAssociateMatch(match.project.id)}
                                className="h-7 px-2 text-[11px] border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 shrink-0"
                              >
                                Associate
                              </Button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 gap-1 pt-1 border-t border-slate-800/70">
                            {match.criteria.map((c) => (
                              <div
                                key={c.key}
                                className="flex items-start gap-1.5 text-[11px]"
                              >
                                <span className="mt-0.5">{criterionIcon(c.status)}</span>
                                <span className="text-slate-400 font-medium min-w-[88px] shrink-0">
                                  {c.label}:
                                </span>
                                <span
                                  className={
                                    c.status === "unknown"
                                      ? "text-slate-500 italic"
                                      : c.status === "mismatch"
                                        ? "text-rose-300"
                                        : "text-slate-300"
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
