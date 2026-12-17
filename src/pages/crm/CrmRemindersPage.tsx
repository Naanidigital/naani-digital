import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { crmFollowUpUrl, crmLeadUrl } from "@/lib/crmNavigation";
import { isArchivedLeadStatus } from "@/lib/crmCountsEngine";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Clock,
  ExternalLink,
  Loader2,
  MessageSquare,
  Phone,
  RefreshCw,
} from "lucide-react";
import type { CrmFollowUp, CrmLead } from "@/types/crm";
import {
  completeFollowUp,
  fetchFollowUpDashboardDataset,
  rescheduleFollowUp,
} from "@/lib/crmFollowUpsService";
import { classifyFollowUpBucket } from "@/lib/followUpIntelligence";
import { formatDisplayDateTime, formatTelHref, formatWhatsAppHref } from "@/components/crm/leads/leadConstants";
import { handleDirectWhatsAppAnchorClick } from "@/lib/whatsappPhone";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type ReminderBucket = "overdue" | "today" | "upcoming" | "completed";

export const CrmRemindersPage: React.FC = () => {
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [followUps, setFollowUps] = useState<CrmFollowUp[]>([]);
  const paramBucket = searchParams.get("bucket") as ReminderBucket | null;
  const focusFollowUpId = searchParams.get("followUpId");
  const [section, setSection] = useState<ReminderBucket>(
    paramBucket && ["overdue", "today", "upcoming", "completed"].includes(paramBucket)
      ? paramBucket
      : "overdue"
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  const [reschedTarget, setReschedTarget] = useState<CrmFollowUp | null>(null);
  const [reschedDateTime, setReschedDateTime] = useState("");
  const [reschedNotes, setReschedNotes] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const ds = await fetchFollowUpDashboardDataset();
      setLeads(ds.leads);
      setFollowUps(ds.followUps);
    } catch (err) {
      toast({
        title: "Failed to load reminders",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const next = searchParams.get("bucket") as ReminderBucket | null;
    if (next && ["overdue", "today", "upcoming", "completed"].includes(next)) {
      setSection(next);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!focusFollowUpId || followUps.length === 0) return;
    const target = followUps.find((f) => f.id === focusFollowUpId);
    if (!target) return;
    const bucket = classifyFollowUpBucket(target);
    if (bucket === "overdue" || bucket === "today" || bucket === "upcoming" || bucket === "completed") {
      setSection(bucket);
    }
  }, [focusFollowUpId, followUps]);

  const handleSelectSection = (next: ReminderBucket) => {
    setSection(next);
    const params = new URLSearchParams(searchParams);
    params.set("bucket", next);
    setSearchParams(params, { replace: true });
  };

  const leadMap = useMemo(() => new Map(leads.map((l) => [l.id, l])), [leads]);
  const activeLeadIdSet = useMemo(
    () => new Set(leads.filter((l) => !isArchivedLeadStatus(l.status)).map((l) => l.id)),
    [leads]
  );

  const buckets = useMemo(() => {
    const overdue: CrmFollowUp[] = [];
    const today: CrmFollowUp[] = [];
    const upcoming: CrmFollowUp[] = [];
    const completed: CrmFollowUp[] = [];
    for (const fu of followUps) {
      if (!activeLeadIdSet.has(fu.lead_id)) continue;
      const b = classifyFollowUpBucket(fu);
      if (b === "overdue") overdue.push(fu);
      else if (b === "today") today.push(fu);
      else if (b === "upcoming") upcoming.push(fu);
      else if (b === "completed") completed.push(fu);
    }
    return { overdue, today, upcoming, completed };
  }, [followUps, activeLeadIdSet]);

  const handleMarkDone = async (fu: CrmFollowUp) => {
    setBusyId(fu.id);
    try {
      await completeFollowUp(fu.id);
      toast({ title: "Reminder completed", description: "Follow-up saved as completed." });
      await loadData();
    } catch (err) {
      toast({
        title: "Could not complete reminder",
        description: err instanceof Error ? err.message : "Backend error",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleReschedule = async () => {
    if (!reschedTarget || !reschedDateTime) return;
    setBusyId(reschedTarget.id);
    try {
      await rescheduleFollowUp(
        reschedTarget.id,
        new Date(reschedDateTime).toISOString(),
        reschedNotes || undefined
      );
      toast({ title: "Reminder rescheduled" });
      setReschedTarget(null);
      setReschedNotes("");
      await loadData();
    } catch (err) {
      toast({
        title: "Could not reschedule",
        description: err instanceof Error ? err.message : "Backend error",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const list = buckets[section];

  return (
    <div className="w-full min-w-0 max-w-7xl mx-auto space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Reminders</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Due now, today&apos;s callbacks, upcoming tasks &amp; completed history
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadData()} className="bg-white border-slate-200 text-slate-700">
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Link to="/crm/follow-ups">
            <Button size="sm" className="bg-[#0F172A] hover:bg-slate-800 text-white">
              Full Follow-Ups Workspace
            </Button>
          </Link>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { id: "overdue", label: "Due Now / Overdue", count: buckets.overdue.length, tone: buckets.overdue.length > 0 ? "text-red-700 border-red-200 bg-red-50/40" : "text-slate-900" },
          { id: "today", label: "Due Today", count: buckets.today.length, tone: "text-amber-700" },
          { id: "upcoming", label: "Upcoming", count: buckets.upcoming.length, tone: "text-blue-700" },
          { id: "completed", label: "Completed", count: buckets.completed.length, tone: "text-emerald-700" },
        ].map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => handleSelectSection(card.id as ReminderBucket)}
            className={`text-left bg-white border rounded-xl p-4 transition-all ${
              section === card.id ? "ring-2 ring-[#0F172A] border-[#0F172A]" : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="text-xs font-medium text-slate-500">{card.label}</div>
            <div className={`text-2xl font-bold mt-1 ${card.tone}`}>{card.count}</div>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl py-16 text-center text-slate-500 text-sm">
          <Loader2 className="w-6 h-6 animate-spin text-[#0F172A] mx-auto mb-2" />
          Loading reminders...
        </div>
      ) : list.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
          No reminders in this bucket.
        </div>
      ) : (
        <div className="space-y-2.5">
          {list.map((fu) => {
            const lead = leadMap.get(fu.lead_id);
            const isOverdue = section === "overdue";
            const isHighlighted = Boolean(focusFollowUpId && fu.id === focusFollowUpId);
            return (
              <div
                key={fu.id}
                className={`bg-white border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-shadow ${
                  isHighlighted ? "border-amber-500 ring-2 ring-amber-400/50 shadow-sm" : "border-slate-200"
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={crmLeadUrl(fu.lead_id)}
                      className="font-semibold text-sm text-slate-900 hover:text-amber-700 hover:underline"
                    >
                      {lead?.full_name || lead?.phone || "Customer"}
                    </Link>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-slate-100 text-slate-700">
                      {lead?.status?.replace(/_/g, " ") || "lead"}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                        fu.priority === "urgent" || fu.priority === "high"
                          ? "bg-red-50 text-red-700 border border-red-200"
                          : "bg-amber-50 text-amber-800 border border-amber-200"
                      }`}
                    >
                      {fu.priority}
                    </span>
                  </div>
                  <Link
                    to={crmFollowUpUrl({
                      followUpId: fu.id,
                      tab: isOverdue ? "overdue" : section,
                      leadId: fu.lead_id,
                    })}
                    className="text-xs font-medium text-slate-800 hover:text-amber-700 hover:underline block"
                  >
                    {fu.purpose}
                  </Link>
                  <div className={`text-xs flex items-center gap-1.5 ${isOverdue ? "text-red-600 font-medium" : "text-slate-500"}`}>
                    {isOverdue ? <AlertTriangle className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                    Due {formatDisplayDateTime(fu.scheduled_at)}
                    {lead?.project_name ? ` · ${lead.project_name}` : ""}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:shrink-0">
                  {lead?.phone && (
                    <>
                      <a
                        href={formatTelHref(lead.phone)}
                        data-lead-gate-skip="true"
                        className="inline-flex items-center justify-center gap-1 px-2.5 h-10 sm:h-8 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        Call
                      </a>
                      <a
                        href={formatWhatsAppHref(lead.phone, lead.normalized_phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-lead-gate-skip="true"
                        onClick={(e) =>
                          handleDirectWhatsAppAnchorClick(e, lead.phone, lead.normalized_phone, (reason) =>
                            toast({ title: "Cannot open WhatsApp", description: reason, variant: "destructive" })
                          )
                        }
                        className="inline-flex items-center justify-center gap-1 px-2.5 h-10 sm:h-8 rounded-md border border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        WhatsApp
                      </a>
                    </>
                  )}
                  {fu.status === "pending" && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === fu.id}
                        onClick={() => {
                          setReschedTarget(fu);
                          setReschedDateTime(fu.scheduled_at.slice(0, 16));
                        }}
                        className="flex-1 sm:flex-initial h-10 sm:h-8 text-xs bg-white border-slate-200 text-slate-700"
                      >
                        <CalendarClock className="w-3.5 h-3.5 mr-1" />
                        Reschedule
                      </Button>
                      <Button
                        size="sm"
                        disabled={busyId === fu.id}
                        onClick={() => void handleMarkDone(fu)}
                        className="flex-1 sm:flex-initial h-10 sm:h-8 text-xs bg-[#0F172A] hover:bg-slate-800 text-white"
                      >
                        <Check className="w-3.5 h-3.5 mr-1" />
                        Done
                      </Button>
                    </>
                  )}
                  <Link
                    to={`/crm/leads?leadId=${fu.lead_id}`}
                    className="inline-flex items-center justify-center gap-1 px-3 h-10 sm:h-8 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Open Lead <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reschedule Modal */}
      <Dialog open={Boolean(reschedTarget)} onOpenChange={(o) => !o && setReschedTarget(null)}>
        <DialogContent className="bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle>Reschedule Reminder</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <div>
              <label className="block mb-1 font-medium text-slate-700">New Date &amp; Time</label>
              <Input type="datetime-local" value={reschedDateTime} onChange={(e) => setReschedDateTime(e.target.value)} className="h-11 sm:h-9 bg-slate-50 border-slate-200 text-slate-900 text-base sm:text-xs" />
            </div>
            <div>
              <label className="block mb-1 font-medium text-slate-700">Notes</label>
              <Textarea value={reschedNotes} onChange={(e) => setReschedNotes(e.target.value)} placeholder="Optional rescheduling note" className="bg-slate-50 border-slate-200 text-slate-900 text-base sm:text-xs" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReschedTarget(null)} className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900">Cancel</Button>
            <Button onClick={() => void handleReschedule()} className="bg-[#0F172A] hover:bg-slate-800 text-white">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
