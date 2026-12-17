import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  fetchCampaignsAndApprovalsPhase7b,
  transitionCampaignPhase7b,
  type Phase7bAudienceSnapshotRecord,
  type Phase7bCampaignApprovalRecord,
  type Phase7bCampaignRecord,
} from "@/lib/whatsappCampaignPhase7bService";
import { Button } from "@/components/ui/button";
import {
  Archive,
  Ban,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";

export const CampaignApprovalsTab: React.FC = () => {
  const { role } = useCrmAuth();
  const { toast } = useToast();
  const isAdmin = role === "admin";
  const isAgent = role === "agent";

  const [campaigns, setCampaigns] = useState<Phase7bCampaignRecord[]>([]);
  const [approvals, setApprovals] = useState<Phase7bAudienceSnapshotRecord[] | Phase7bCampaignApprovalRecord[]>([]);
  const [snapshots, setSnapshots] = useState<Phase7bAudienceSnapshotRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [scheduleTarget, setScheduleTarget] = useState<Phase7bCampaignRecord | null>(null);
  const [scheduleInput, setScheduleInput] = useState("");
  const [rejectTarget, setRejectTarget] = useState<Phase7bCampaignRecord | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchCampaignsAndApprovalsPhase7b();
      setCampaigns(res.campaigns);
      setApprovals(res.approvals);
      setSnapshots(res.snapshots);
    } catch (err: unknown) {
      toast({
        title: "Failed loading approvals queue",
        description: err instanceof Error ? err.message : "Database error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    if (statusFilter === "ALL") return campaigns;
    return campaigns.filter((c) => c.status === statusFilter);
  }, [campaigns, statusFilter]);

  const snapshotByCampaign = useMemo(() => {
    const map = new Map<string, Phase7bAudienceSnapshotRecord>();
    for (const s of snapshots) {
      if (!map.has(s.campaign_id)) map.set(s.campaign_id, s);
    }
    return map;
  }, [snapshots]);

  const runAction = async (
    camp: Phase7bCampaignRecord,
    action:
      | "submit_for_approval"
      | "approve"
      | "reject"
      | "return_to_draft"
      | "schedule"
      | "archive"
      | "cancel"
      | "execute",
    scheduledAtIso?: string,
    notes?: string
  ) => {
    setBusyId(camp.id);
    try {
      const res = await transitionCampaignPhase7b({
        campaignId: camp.id,
        action,
        scheduledAtIso,
        notes,
      });
      toast({
        title: `Campaign updated: ${res.toStatus}`,
        description: `${camp.name} transitioned from ${res.fromStatus} to ${res.toStatus}.`,
      });
      await loadData();
    } catch (err: unknown) {
      toast({
        title: action === "execute" ? "Execution Blocked Server-Side" : "Action denied",
        description: err instanceof Error ? err.message : "Operation failed.",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-bold text-[#172033] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-amber-700" />
              Campaign Approvals &amp; Schedule Governance
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-bold">
              STAGING — CAMPAIGN EXECUTION DISABLED
            </span>
          </div>
          <p className="text-[#64748B] mt-0.5">
            {isAdmin
              ? "Administrator view: review submitted campaigns, approve/reject drafts, save schedules without sending, or archive campaigns."
              : isAgent
              ? "Agent view: scoped to your own campaign drafts. Submit drafts for admin approval."
              : "Moderator view: submit campaigns for administrator approval. Approval and archiving require admin privileges."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter campaigns by approval status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-[#172033]"
          >
            <option value="ALL">All Statuses</option>
            <option value="awaiting_approval">Awaiting Approval</option>
            <option value="draft">Draft</option>
            <option value="approved">Approved</option>
            <option value="scheduled">Scheduled (Saved Only)</option>
            <option value="rejected">Rejected</option>
            <option value="archived">Archived</option>
          </select>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void loadData()}
            disabled={loading}
            className="border-[#E2E8F0] text-[#172033] h-9"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="p-10 text-center bg-white border border-[#E2E8F0] rounded-2xl text-[#64748B]">
          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-amber-700" />
          Loading campaign approvals...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-10 text-center bg-white border border-[#E2E8F0] rounded-2xl text-[#64748B]">
          No campaigns found in this approval filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => {
            const snap = snapshotByCampaign.get(c.id);
            const isBusy = busyId === c.id;
            return (
              <div
                key={c.id}
                className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-[#172033]">{c.name}</span>
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 text-amber-800 border border-[#E2E8F0] uppercase">
                        {c.status}
                      </span>
                      {c.execution_disabled && (
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">
                          Execution Disabled
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#64748B] mt-0.5">
                      Template: <code className="text-slate-700">{c.template_name}</code> · Category:{" "}
                      {c.campaign_category || c.campaign_type}
                      {c.scheduled_at && ` · Scheduled (No Send): ${new Date(c.scheduled_at).toLocaleString()}`}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(c.status === "draft" || c.status === "rejected") && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void runAction(c, "submit_for_approval")}
                        className="h-7 px-2.5 text-[11px] bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold"
                      >
                        <Send className="w-3 h-3 mr-1" /> Submit for Approval
                      </Button>
                    )}

                    {isAdmin && (c.status === "awaiting_approval" || c.status === "draft") && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void runAction(c, "approve", undefined, "Approved by admin")}
                        className="h-7 px-2.5 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                      >
                        <CheckCircle2 className="w-3 h-3 mr-1" /> Approve
                      </Button>
                    )}

                    {isAdmin && c.status === "awaiting_approval" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectTarget(c);
                          setRejectReason("");
                        }}
                        className="h-7 px-2.5 text-[11px] border-red-200 text-red-700 hover:bg-red-50"
                      >
                        <XCircle className="w-3 h-3 mr-1" /> Reject
                      </Button>
                    )}

                    {isAdmin && (c.status === "approved" || c.status === "awaiting_approval") && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => {
                          setScheduleTarget(c);
                          setScheduleInput("");
                        }}
                        className="h-7 px-2.5 text-[11px] border-sky-200 text-sky-700 hover:bg-sky-50"
                      >
                        <Calendar className="w-3 h-3 mr-1" /> Schedule (Save Only)
                      </Button>
                    )}

                    {isAdmin && c.status !== "archived" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isBusy}
                        onClick={() => void runAction(c, "archive")}
                        className="h-7 px-2 text-[11px] text-[#64748B] hover:text-red-700"
                      >
                        <Archive className="w-3 h-3 mr-1" /> Archive
                      </Button>
                    )}

                    {c.status === "rejected" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isBusy}
                        onClick={() => void runAction(c, "return_to_draft")}
                        className="h-7 px-2 text-[11px] text-slate-700"
                      >
                        <RotateCcw className="w-3 h-3 mr-1" /> Return to Draft
                      </Button>
                    )}

                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled
                      title="Campaign execution disabled on staging"
                      className="h-7 px-2 text-[11px] text-red-700/50 cursor-not-allowed"
                    >
                      <Ban className="w-3 h-3 mr-1" /> Execution Disabled
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-2.5">
                  <div>
                    <span className="text-[#64748B] block text-[10px]">Matching</span>
                    <span className="text-[#172033] font-bold">
                      {snap?.total_matching ?? c.total_recipients}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block text-[10px]">Eligible Opt-In</span>
                    <span className="text-emerald-700 font-bold">
                      {snap?.eligible_count ?? c.eligible_recipients}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block text-[10px]">Missing Opt-In</span>
                    <span className="text-amber-800 font-bold">
                      {snap?.missing_opt_in_count ?? 0}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block text-[10px]">Suppressed/Opt-Out</span>
                    <span className="text-red-700 font-bold">
                      {(snap?.suppressed_count ?? 0) + (snap?.opted_out_count ?? c.opted_out_count)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block text-[10px]">Snapshot Hash</span>
                    <span className="text-[#64748B]">{snap?.snapshot_hash || "Legacy"}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Recent Approval Audit Decisions */}
      {(approvals as Phase7bCampaignApprovalRecord[]).length > 0 && (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-2">
          <div className="font-bold text-[#172033] flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-700" /> Recent Approval Audit Decisions
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {(approvals as Phase7bCampaignApprovalRecord[]).slice(0, 15).map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between gap-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-1.5 text-[11px]"
              >
                <span>
                  <strong className="text-amber-800 uppercase">{a.action}</strong> ({a.from_status} →{" "}
                  {a.to_status}) by {a.actor_email || "Staff"} ({a.actor_role || "staff"})
                  {a.notes ? ` — ${a.notes}` : ""}
                </span>
                <span className="text-[#64748B] shrink-0">
                  {new Date(a.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Schedule Modal */}
      {scheduleTarget && (
        <div className="fixed inset-0 z-50 bg-[#F8FAFC] flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 max-w-md w-full space-y-3">
            <h4 className="text-sm font-bold text-[#172033]">
              Schedule Campaign (Save Record Only)
            </h4>
            <p className="text-[#64748B]">
              Saves schedule metadata for <strong>{scheduleTarget.name}</strong>.{" "}
              <strong>STAGING — CAMPAIGN EXECUTION DISABLED</strong> prevents automatic worker dispatch.
            </p>
            <input
              type="datetime-local"
              value={scheduleInput}
              onChange={(e) => setScheduleInput(e.target.value)}
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033]"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setScheduleTarget(null)}
                className="border-[#E2E8F0] text-slate-700"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!scheduleInput}
                onClick={async () => {
                  const target = scheduleTarget;
                  const iso = new Date(scheduleInput).toISOString();
                  setScheduleTarget(null);
                  await runAction(target, "schedule", iso, "Scheduled without execution");
                }}
                className="bg-sky-600 hover:bg-sky-700 text-white font-bold"
              >
                Save Schedule
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-[#F8FAFC] flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 max-w-md w-full space-y-3">
            <h4 className="text-sm font-bold text-[#172033]">Reject / Return Campaign</h4>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason for rejecting or returning draft..."
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033]"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setRejectTarget(null)}
                className="border-[#E2E8F0] text-slate-700"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={async () => {
                  const target = rejectTarget;
                  const r = rejectReason;
                  setRejectTarget(null);
                  await runAction(target, "reject", undefined, r || "Returned for edits");
                }}
                className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
              >
                Confirm Reject
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
