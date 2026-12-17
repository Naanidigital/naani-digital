import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { crmSupabase, CRM_PROJECT_REF } from "@/integrations/supabase/crmClient";
import { computeSharedCrmCounts, isArchivedLeadStatus } from "@/lib/crmCountsEngine";
import { formatTelHref, formatWhatsAppHref } from "@/components/crm/leads/leadConstants";
import { handleDirectWhatsAppAnchorClick } from "@/lib/whatsappPhone";
import { useToast } from "@/hooks/use-toast";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BellRing,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Flame,
  Handshake,
  Home,
  MapPin,
  MessageSquare,
  Phone,
  PhoneCall,
  RefreshCw,
  Target,
  TrendingUp,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface OverviewLead {
  id: string;
  full_name: string | null;
  phone: string;
  normalized_phone?: string | null;
  status: string;
  looking_for: string | null;
  project_name: string | null;
  preferred_location: string | null;
  created_at: string;
}

interface OverviewFollowUp {
  id: string;
  lead_id: string;
  scheduled_at: string;
  purpose: string | null;
  priority: string;
  status: string;
}

interface OverviewSiteVisit {
  id: string;
  lead_id: string;
  project_name: string | null;
  visit_date: string;
  visit_time: string;
  status: string;
}

interface DashboardStats {
  totalLeads: number;
  archivedLeads: number;
  newLeads: number;
  contactedLeads: number;
  interestedLeads: number;
  visitStageLeads: number;
  visitDoneLeads: number;
  scheduledSiteVisits: number;
  awaitingVisitBooking: number;
  visitCompletedCount: number;
  negotiationLeads: number;
  bookedDeals: number;
  lookingForProperty: number;
  lostDeadLeads: number;
  dueTodayFollowUps: number;
  overdueFollowUps: number;
  upcomingSiteVisits: number;
  unreadMessages: number;
  monthlyTarget: number;
  monthlyClosedActual: number;
}

export const CrmOverviewPage: React.FC = () => {
  const { toast } = useToast();
  const [stats, setStats] = useState<DashboardStats>({
    totalLeads: 0,
    archivedLeads: 0,
    newLeads: 0,
    contactedLeads: 0,
    interestedLeads: 0,
    visitStageLeads: 0,
    visitDoneLeads: 0,
    scheduledSiteVisits: 0,
    awaitingVisitBooking: 0,
    visitCompletedCount: 0,
    negotiationLeads: 0,
    bookedDeals: 0,
    lookingForProperty: 0,
    lostDeadLeads: 0,
    dueTodayFollowUps: 0,
    overdueFollowUps: 0,
    upcomingSiteVisits: 0,
    unreadMessages: 0,
    monthlyTarget: 5,
    monthlyClosedActual: 0,
  });

  const [hotLeads, setHotLeads] = useState<OverviewLead[]>([]);
  const [todayFollowUps, setTodayFollowUps] = useState<OverviewFollowUp[]>([]);
  const [upcomingVisits, setUpcomingVisits] = useState<OverviewSiteVisit[]>([]);
  const [leadLookup, setLeadLookup] = useState<Map<string, OverviewLead>>(new Map());
  const [loading, setLoading] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadDashboardData = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const monthStart = `${new Date().toISOString().slice(0, 7)}-01`;
      const [leadsRes, reqRes, fuRes, svRes, convRes, targetRes] = await Promise.all([
        crmSupabase
          .from("crm_leads")
          .select("id, full_name, phone, normalized_phone, status, looking_for, project_name, preferred_location, created_at")
          .order("created_at", { ascending: false }),
        crmSupabase.from("crm_lead_requirements").select("lead_id"),
        crmSupabase
          .from("crm_follow_ups")
          .select("id, lead_id, scheduled_at, purpose, priority, status")
          .eq("status", "pending")
          .order("scheduled_at", { ascending: true }),
        crmSupabase
          .from("crm_site_visits")
          .select("id, lead_id, project_name, visit_date, visit_time, status")
          .order("visit_date", { ascending: true }),
        crmSupabase.from("crm_conversations").select("unread_count").gt("unread_count", 0),
        crmSupabase
          .from("crm_sales_targets")
          .select("target_closures")
          .is("owner_id", null)
          .eq("target_month", monthStart)
          .maybeSingle(),
      ]);

      if (leadsRes.error) throw new Error(leadsRes.error.message);

      const allLeads = (leadsRes.data ?? []) as OverviewLead[];
      const activeLeads = allLeads.filter((l) => !isArchivedLeadStatus(l.status));
      const activeLeadIds = new Set(activeLeads.map((l) => l.id));
      const map = new Map(activeLeads.map((l) => [l.id, l]));
      setLeadLookup(map);

      const reqLeadSet = new Set((reqRes.data ?? []).map((r) => r.lead_id));
      const followUpRows = (fuRes.data ?? []) as OverviewFollowUp[];
      const allSiteVisits = (svRes.data ?? []) as OverviewSiteVisit[];

      const shared = computeSharedCrmCounts({
        leads: allLeads,
        followUps: followUpRows,
        siteVisits: allSiteVisits,
        requirementLeadIds: reqLeadSet,
      });

      const nowMs = Date.now();
      const istNow = new Date(nowMs + 5.5 * 60 * 60 * 1000);
      const todayIst = istNow.toISOString().slice(0, 10);
      const dueList: OverviewFollowUp[] = [];
      for (const fu of followUpRows) {
        if (!activeLeadIds.has(fu.lead_id)) continue;
        const ms = new Date(fu.scheduled_at).getTime();
        const istDate = new Date(ms + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
        if (ms < nowMs || istDate === todayIst) {
          dueList.push(fu);
        }
      }

      const openVisitsList = allSiteVisits.filter(
        (sv) => activeLeadIds.has(sv.lead_id) && (sv.status === "scheduled" || sv.status === "confirmed")
      );
      const unreadTotal = (convRes.data ?? []).reduce((s, c) => s + (c.unread_count || 0), 0);

      setStats({
        totalLeads: shared.activeLeadsCount,
        archivedLeads: shared.archivedLeadsCount,
        newLeads: shared.newLeads,
        contactedLeads: shared.contactedLeads,
        interestedLeads: shared.qualifiedLeads,
        visitStageLeads: shared.visitStageLeads,
        visitDoneLeads: shared.visitDoneLeads,
        scheduledSiteVisits: shared.scheduledSiteVisitsCount,
        awaitingVisitBooking: shared.leadsAwaitingVisitSchedulingCount,
        visitCompletedCount: shared.completedSiteVisitsCount,
        negotiationLeads: shared.negotiationLeads,
        bookedDeals: shared.closedWonLeads,
        lookingForProperty: shared.lookingForProperty,
        lostDeadLeads: shared.closedLostLeads,
        dueTodayFollowUps: shared.dueTodayFollowUpsCount,
        overdueFollowUps: shared.overdueFollowUpsCount,
        upcomingSiteVisits: shared.scheduledSiteVisitsCount,
        unreadMessages: unreadTotal,
        monthlyTarget: targetRes.data?.target_closures ?? 5,
        monthlyClosedActual: shared.monthlyClosedActual,
      });

      setHotLeads(
        activeLeads
          .filter((l) => l.status === "negotiation" || l.status === "qualified" || l.status === "site_visit_done")
          .slice(0, 5)
      );
      setTodayFollowUps(dueList.slice(0, 5));
      setUpcomingVisits(openVisitsList.slice(0, 5));
      setLastRefreshed(new Date());
    } catch (err: unknown) {
      setFetchError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboardData();
    const channel = crmSupabase
      .channel("crm-overview-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "crm_leads" }, () => void loadDashboardData())
      .on("postgres_changes", { event: "*", schema: "public", table: "crm_follow_ups" }, () => void loadDashboardData())
      .on("postgres_changes", { event: "*", schema: "public", table: "crm_site_visits" }, () => void loadDashboardData())
      .subscribe();
    return () => {
      void crmSupabase.removeChannel(channel);
    };
  }, []);

  const kpiCards = [
    {
      label: "Active Leads",
      count: stats.totalLeads,
      icon: Users,
      to: "/crm/leads",
      tone: "text-slate-900",
      iconBg: "bg-slate-100 text-slate-700",
      subLabel: stats.archivedLeads > 0 ? `${stats.archivedLeads} archived →` : undefined,
      subTo: stats.archivedLeads > 0 ? "/crm/leads?status=archived" : undefined,
    },
    { label: "New", count: stats.newLeads, icon: UserPlus, to: "/crm/leads?status=new", tone: "text-blue-700", iconBg: "bg-blue-50 text-blue-600" },
    { label: "Contacted", count: stats.contactedLeads, icon: PhoneCall, to: "/crm/leads?status=contacted", tone: "text-indigo-700", iconBg: "bg-indigo-50 text-indigo-600" },
    { label: "Interested", count: stats.interestedLeads, icon: CheckCircle2, to: "/crm/leads?status=qualified", tone: "text-amber-700", iconBg: "bg-amber-50 text-amber-600" },
    {
      label: "Site Visits Booked",
      count: stats.scheduledSiteVisits,
      icon: MapPin,
      to: "/crm/site-visits?tab=scheduled",
      tone: "text-purple-700",
      iconBg: "bg-purple-50 text-purple-600",
      subLabel: stats.awaitingVisitBooking > 0 ? `${stats.awaitingVisitBooking} awaiting slot` : undefined,
      subTo: stats.awaitingVisitBooking > 0 ? "/crm/site-visits?tab=needs_scheduling" : undefined,
    },
    { label: "Site Visit Completed", count: stats.visitCompletedCount, icon: CalendarCheck, to: "/crm/site-visits?tab=completed", tone: "text-cyan-700", iconBg: "bg-cyan-50 text-cyan-600" },
    { label: "Negotiation", count: stats.negotiationLeads, icon: Handshake, to: "/crm/leads?status=negotiation", tone: "text-orange-700", iconBg: "bg-orange-50 text-orange-600" },
    { label: "Booked", count: stats.bookedDeals, icon: Award, to: "/crm/finance?tab=bookings", tone: "text-emerald-700", iconBg: "bg-emerald-50 text-emerald-600" },
    { label: "Looking for Property", count: stats.lookingForProperty, icon: Home, to: "/crm/leads?hasReq=yes", tone: "text-sky-700", iconBg: "bg-sky-50 text-sky-600" },
    { label: "Lost / Dead", count: stats.lostDeadLeads, icon: XCircle, to: "/crm/leads?status=closed_lost", tone: "text-rose-700", iconBg: "bg-rose-50 text-rose-600" },
  ];

  const pipelineStages = [
    { label: "New Enquiry", status: "new", count: stats.newLeads, color: "bg-blue-500" },
    { label: "Contacted", status: "contacted", count: stats.contactedLeads, color: "bg-indigo-500" },
    { label: "Interested / Qualified", status: "qualified", count: stats.interestedLeads, color: "bg-amber-500" },
    {
      label: `Site Visit Stage (${stats.scheduledSiteVisits} booked)`,
      status: "site_visit_scheduled",
      count: stats.visitStageLeads,
      color: "bg-purple-500",
    },
    {
      label: "Site Visit Done",
      status: "site_visit_done",
      count: stats.visitDoneLeads,
      color: "bg-cyan-500",
    },
    { label: "Negotiation", status: "negotiation", count: stats.negotiationLeads, color: "bg-orange-500" },
    { label: "Closing Won", status: "closed_won", count: stats.bookedDeals, color: "bg-emerald-500" },
  ];

  return (
    <div className="w-full min-w-0 space-y-5 sm:space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Sales Command Center</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Your real estate sales plan for today</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400 hidden sm:inline font-mono">
            {CRM_PROJECT_REF} · Synced {lastRefreshed.toLocaleTimeString()}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadDashboardData()}
            disabled={loading}
            className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Link to="/crm/leads">
            <Button size="sm" className="bg-[#0F172A] hover:bg-slate-800 text-white">
              Manage Leads
            </Button>
          </Link>
        </div>
      </div>

      {fetchError && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-amber-800 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>{fetchError}</div>
        </div>
      )}

      {/* Alerts Bar */}
      {(stats.overdueFollowUps > 0 || stats.dueTodayFollowUps > 0 || stats.unreadMessages > 0) && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-slate-900">
              <BellRing className="w-4 h-4 text-amber-600" />
              Follow-Up Alerts:
            </div>
            {stats.overdueFollowUps > 0 && (
              <Link
                to="/crm/reminders?bucket=overdue"
                className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 font-medium hover:bg-red-100 transition-colors"
              >
                {stats.overdueFollowUps} Overdue
              </Link>
            )}
            <Link
              to="/crm/reminders?bucket=today"
              className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-medium hover:bg-amber-100 transition-colors"
            >
              {stats.dueTodayFollowUps} Due Today
            </Link>
            <Link
              to="/crm/site-visits?tab=scheduled"
              className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-medium hover:bg-blue-100 transition-colors"
            >
              {stats.upcomingSiteVisits} Booked Site Visits
            </Link>
            {stats.awaitingVisitBooking > 0 && (
              <Link
                to="/crm/site-visits?tab=needs_scheduling"
                className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 font-medium hover:bg-purple-100 transition-colors"
              >
                {stats.awaitingVisitBooking} Awaiting Visit Slot
              </Link>
            )}
            {stats.unreadMessages > 0 && (
              <Link
                to="/crm/inbox"
                className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium hover:bg-emerald-100 transition-colors"
              >
                {stats.unreadMessages} Unread WhatsApp
              </Link>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Link to="/crm/reminders" className="text-xs font-semibold text-[#0F172A] hover:underline">
              Open Reminders →
            </Link>
          </div>
        </div>
      )}

      {/* 10 Compact KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3 w-full min-w-0">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="group min-w-0 bg-white border border-slate-200 rounded-xl p-3 sm:p-4 flex flex-col justify-between hover:border-slate-400 hover:shadow-sm transition-all shadow-2xs"
            >
              <Link to={card.to} className="block">
                <div className="flex items-start justify-between gap-1.5 min-w-0">
                  <span className="text-[11px] sm:text-xs font-medium text-slate-500 break-words leading-snug group-hover:text-slate-800">
                    {card.label}
                  </span>
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${card.iconBg}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className={`text-2xl font-bold mt-2 ${card.tone}`}>{card.count}</div>
              </Link>
              <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between gap-1 flex-wrap">
                <Link
                  to={card.to}
                  className="text-[11px] font-semibold text-slate-600 hover:text-[#0F172A] inline-flex items-center gap-1"
                >
                  View <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                </Link>
                {card.subLabel && card.subTo && (
                  <Link
                    to={card.subTo}
                    className="text-[10px] font-semibold text-amber-700 hover:underline"
                  >
                    {card.subLabel}
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Pipeline & Monthly Target */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Stage-wise Lead Pipeline */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#0F172A]" />
                Lead Pipeline — Stage-Wise Distribution
              </h2>
              <p className="text-xs text-slate-500">Live count breakdown across sales stages</p>
            </div>
            <Link to="/crm/leads?view=pipeline" className="text-xs font-semibold text-[#0F172A] hover:underline">
              Open Pipeline →
            </Link>
          </div>
          <div className="space-y-2">
            {pipelineStages.map((st) => {
              const pct = stats.totalLeads > 0 ? Math.round((st.count / stats.totalLeads) * 100) : 0;
              return (
                <Link
                  key={st.label}
                  to={`/crm/leads?status=${encodeURIComponent(st.status)}`}
                  className="block p-1.5 -mx-1.5 rounded-lg hover:bg-slate-50 transition-colors space-y-1 group"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 group-hover:text-slate-900">{st.label}</span>
                    <span className="font-semibold text-slate-900">
                      {st.count} <span className="text-slate-400 font-normal">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded-full ${st.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Monthly Booking Target */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Target className="w-4 h-4 text-amber-600" />
                Monthly Booking Target
              </h2>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                {new Date().toISOString().slice(0, 7)}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">Actual closed deals vs configured target</p>

            <div className="mt-5 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-slate-900">{stats.monthlyClosedActual}</span>
              <span className="text-sm text-slate-500">/ {stats.monthlyTarget} deals</span>
            </div>

            <div className="mt-3 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600"
                style={{
                  width: `${Math.min(100, stats.monthlyTarget > 0 ? Math.round((stats.monthlyClosedActual / stats.monthlyTarget) * 100) : 0)}%`,
                }}
              />
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
            <div className="flex justify-between">
              <span>Remaining to hit target</span>
              <span className="font-semibold text-slate-900">
                {Math.max(0, stats.monthlyTarget - stats.monthlyClosedActual)} deals
              </span>
            </div>
            <Link
              to="/crm/analytics"
              className="block text-center w-full py-2 rounded-lg bg-[#0F172A] text-white font-medium hover:bg-slate-800 transition-colors"
            >
              Open Full Sales Analytics
            </Link>
          </div>
        </div>
      </div>

      {/* Bottom 3 Action Panels: Today's Follow-Ups | Upcoming Site Visits | Hot Leads */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Today's Follow-ups */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-600" />
              Today&apos;s Follow-ups
            </h2>
            <Link to="/crm/reminders" className="text-xs font-semibold text-[#0F172A] hover:underline">
              View all →
            </Link>
          </div>
          {todayFollowUps.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              No overdue or due-today follow-ups pending.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {todayFollowUps.map((fu) => {
                const lead = leadLookup.get(fu.lead_id);
                const isOver = new Date(fu.scheduled_at).getTime() < Date.now();
                return (
                  <div key={fu.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/crm/leads?leadId=${encodeURIComponent(fu.lead_id)}`}
                        className="text-xs font-semibold text-slate-900 hover:text-amber-700 hover:underline truncate block"
                      >
                        {lead?.full_name || lead?.phone || "Customer"}
                      </Link>
                      <Link
                        to={`/crm/reminders?bucket=${isOver ? "overdue" : "today"}&followUpId=${encodeURIComponent(fu.id)}`}
                        className="text-[11px] text-slate-500 hover:text-slate-800 truncate block"
                      >
                        {fu.purpose || "Follow-up call"}
                      </Link>
                    </div>
                    <Link
                      to={`/crm/reminders?bucket=${isOver ? "overdue" : "today"}&followUpId=${encodeURIComponent(fu.id)}`}
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 hover:opacity-80 ${
                        isOver ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {isOver ? "Overdue" : "Today"}
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Upcoming Site Visits */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-purple-600" />
              Upcoming Site Visits
            </h2>
            <Link to="/crm/site-visits" className="text-xs font-semibold text-[#0F172A] hover:underline">
              View all →
            </Link>
          </div>
          {upcomingVisits.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">No upcoming site visits scheduled.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingVisits.map((sv) => {
                const lead = leadLookup.get(sv.lead_id);
                return (
                  <div key={sv.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/crm/leads?leadId=${encodeURIComponent(sv.lead_id)}`}
                        className="text-xs font-semibold text-slate-900 hover:text-amber-700 hover:underline truncate block"
                      >
                        {lead?.full_name || lead?.phone || "Customer"}
                      </Link>
                      <Link
                        to={`/crm/site-visits?tab=scheduled&visitId=${encodeURIComponent(sv.id)}`}
                        className="text-[11px] text-slate-500 hover:text-slate-800 truncate block"
                      >
                        {sv.project_name || "Property Visit"} · {sv.visit_date} {sv.visit_time}
                      </Link>
                    </div>
                    <Link
                      to={`/crm/site-visits?tab=scheduled&visitId=${encodeURIComponent(sv.id)}`}
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 capitalize shrink-0"
                    >
                      {sv.status}
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Hot Leads */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-red-500" />
              Hot &amp; High-Intent Leads
            </h2>
            <Link to="/crm/leads" className="text-xs font-semibold text-[#0F172A] hover:underline">
              All leads →
            </Link>
          </div>
          {hotLeads.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              No hot/negotiation leads marked yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {hotLeads.map((l) => (
                <div key={l.id} className="py-2.5 flex items-center justify-between gap-2">
                  <Link to={`/crm/leads?leadId=${l.id}`} className="min-w-0 hover:underline">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {l.full_name || "Unnamed Prospect"}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {l.project_name || l.preferred_location || l.phone}
                    </div>
                  </Link>
                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={formatTelHref(l.phone)}
                      data-lead-gate-skip="true"
                      className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                      title="Call"
                    >
                      <Phone className="w-3 h-3" />
                    </a>
                    <a
                      href={formatWhatsAppHref(l.phone, l.normalized_phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-lead-gate-skip="true"
                      onClick={(e) =>
                        handleDirectWhatsAppAnchorClick(e, l.phone, l.normalized_phone, (reason) =>
                          toast({ title: "Cannot open WhatsApp", description: reason, variant: "destructive" })
                        )
                      }
                      className="p-1.5 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      title="WhatsApp"
                    >
                      <MessageSquare className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
