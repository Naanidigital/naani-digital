import React, { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { CRM_PROJECT_REF, IS_CRM_STAGING, crmSupabase } from "@/integrations/supabase/crmClient";
import {
  Award,
  BadgeIndianRupee,
  BarChart3,
  BellRing,
  BookOpen,
  CalendarCheck,
  Compass,
  ExternalLink,
  Globe,
  Kanban,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Paintbrush,
  Search,
  Send,
  Settings,
  Shield,
  Users,
  X,
} from "lucide-react";
import { CrmInstallAppControl } from "./CrmInstallAppCard";
import { CrmGlobalSearchDialog } from "./CrmGlobalSearchDialog";

interface NavItem {
  label: string;
  path: string;
  icon: React.ElementType;
  matchExact?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "MAIN",
    items: [
      { label: "Dashboard", path: "/crm", icon: LayoutDashboard, matchExact: true },
      { label: "Leads", path: "/crm/leads", icon: Users },
      { label: "Pipeline", path: "/crm/leads?view=pipeline", icon: Kanban },
      { label: "Properties", path: "/crm/publishing", icon: Globe },
      { label: "Site Visits", path: "/crm/site-visits", icon: MapPin },
      { label: "Follow-ups", path: "/crm/follow-ups", icon: CalendarCheck },
      { label: "Reminders", path: "/crm/reminders", icon: BellRing },
    ],
  },
  {
    title: "SALES & COMMUNICATION",
    items: [
      { label: "WhatsApp Inbox", path: "/crm/inbox", icon: MessageSquare },
      { label: "Campaigns", path: "/crm/campaigns", icon: Send },
      { label: "Closed Deals", path: "/crm/leads?status=closed_won", icon: Award },
    ],
  },
  {
    title: "BUSINESS",
    items: [
      { label: "Interior CRM", path: "/crm/interiors", icon: Paintbrush },
      { label: "Finance", path: "/crm/finance", icon: BadgeIndianRupee },
      { label: "Analytics", path: "/crm/analytics", icon: BarChart3 },
      { label: "Business Intelligence", path: "/crm/business-intelligence", icon: Compass },
    ],
  },
  {
    title: "SETTINGS",
    items: [
      { label: "Blog CMS", path: "/crm/blog", icon: BookOpen },
      { label: "Settings", path: "/crm/settings", icon: Settings },
    ],
  },
];

export const CrmLayout: React.FC = () => {
  const { user, role, signOut } = useCrmAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [dueFollowUpCount, setDueFollowUpCount] = useState(0);
  const location = useLocation();
  const isInbox = location.pathname.startsWith("/crm/inbox");

  useEffect(() => {
    const fetchUnread = async () => {
      try {
        const { count } = await crmSupabase
          .from("crm_conversations")
          .select("*", { count: "exact", head: true })
          .gt("unread_count", 0);
        if (typeof count === "number") setUnreadCount(count);
      } catch {
        // Silent catch
      }
    };

    const fetchDueFollowUps = async () => {
      try {
        const now = new Date();
        const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
        const todayIst = ist.toISOString().slice(0, 10);
        const endOfTodayIso = `${todayIst}T23:59:59+05:30`;
        const { count } = await crmSupabase
          .from("crm_follow_ups")
          .select("*", { count: "exact", head: true })
          .eq("status", "pending")
          .lte("scheduled_at", endOfTodayIso);
        if (typeof count === "number") setDueFollowUpCount(count);
      } catch {
        // Silent catch
      }
    };

    void fetchUnread();
    void fetchDueFollowUps();

    const channel = crmSupabase
      .channel("crm-layout-unread")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "crm_conversations" },
        () => void fetchUnread()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "crm_follow_ups" },
        () => void fetchDueFollowUps()
      )
      .subscribe();

    return () => {
      crmSupabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const isActive = (item: NavItem) => {
    if (item.path.includes("?")) {
      return `${location.pathname}${location.search}` === item.path;
    }
    if (item.matchExact) {
      return location.pathname === item.path;
    }
    if (item.path === "/crm/leads") {
      return (
        location.pathname === "/crm/leads" &&
        !location.search.includes("view=pipeline") &&
        !location.search.includes("status=closed_won")
      );
    }
    return location.pathname.startsWith(item.path);
  };

  const isStaging = IS_CRM_STAGING;
  const projectRef = CRM_PROJECT_REF;

  return (
    <div
      data-lead-gate-skip="true"
      className="min-h-[100dvh] w-full max-w-full overflow-x-clip bg-[#F8FAFC] text-slate-900 flex flex-col md:flex-row font-sans"
    >
      {/* Mobile Header */}
      <header className="md:hidden flex items-center justify-between px-3 sm:px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 bg-white border-b border-slate-200 sticky top-0 z-30 w-full min-w-0">
        <Link to="/crm" className="flex items-center gap-2.5 min-w-0">
          <img
            src="/icons/crm-icon-192.png"
            alt="Naani Projects"
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white object-contain shrink-0"
          />
          <div className="min-w-0 truncate">
            <span className="font-bold text-slate-900 text-sm">Naani CRM</span>
            {isStaging && (
              <span className="text-[10px] bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-0.2 rounded ml-1.5 uppercase font-mono font-bold">
                STAGING
              </span>
            )}
          </div>
        </Link>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 shrink-0"
            aria-label="Global CRM Search"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 shrink-0"
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Fixed Left Sidebar (Desktop) / Slide-over Drawer (Mobile) */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-40 h-[100dvh] md:h-screen w-[min(85vw,18rem)] md:w-64 shrink-0 bg-white border-r border-slate-200 flex flex-col justify-between overscroll-contain transition-transform duration-200 ease-in-out ${
          mobileMenuOpen ? "translate-x-0 flex shadow-2xl" : "-translate-x-full hidden md:flex md:translate-x-0"
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Naani Projects Brand Header */}
          <div className="px-4 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
            <Link to="/crm" className="flex items-center gap-3 min-w-0">
              <img
                src="/icons/crm-icon-192.png"
                alt="Naani Projects"
                className="w-9 h-9 rounded-lg border border-slate-200 bg-white object-contain shrink-0"
              />
              <div className="min-w-0">
                <div className="font-bold text-slate-900 text-sm leading-tight flex items-center gap-1.5 truncate">
                  Naani Projects
                  {isStaging && (
                    <span className="text-[9px] font-mono bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-0.5 rounded font-bold uppercase">
                      STAGING
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-mono text-slate-500 flex items-center gap-1.5 mt-0.5 truncate">
                  <span
                    className={`w-1.5 h-1.5 rounded-full inline-block ${
                      isStaging ? "bg-amber-500" : "bg-emerald-500"
                    }`}
                  />
                  CRM · {projectRef.slice(0, 10)}
                </div>
              </div>
            </Link>
          </div>

          {/* Global Search Trigger */}
          <div className="px-3 pt-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setSearchOpen(true);
              }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] text-xs text-[#64748B] hover:text-[#172033] transition-colors"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 shrink-0 text-[#64748B]" />
                <span>Quick Search CRM...</span>
              </span>
              <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white border border-[#E2E8F0] rounded text-[#64748B]">
                Ctrl K
              </kbd>
            </button>
          </div>

          {/* Grouped Navigation */}
          <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
            {NAV_GROUPS.map((group) => (
              <div key={group.title}>
                <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.title}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = isActive(item);
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                          active
                            ? "bg-[#0F172A] text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${active ? "text-amber-400" : "text-slate-400"}`} />
                        <span className="flex-1 truncate">{item.label}</span>
                        {item.path === "/crm/inbox" && unreadCount > 0 && (
                          <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-white font-semibold text-[10px]">
                            {unreadCount}
                          </span>
                        )}
                        {(item.path === "/crm/follow-ups" || item.path === "/crm/reminders") &&
                          dueFollowUpCount > 0 && (
                            <span
                              className={`px-1.5 py-0.2 rounded-full font-semibold text-[10px] ${
                                active ? "bg-amber-400 text-slate-950" : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {dueFollowUpCount}
                            </span>
                          )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* User Profile, Install PWA & Sign Out */}
        <div className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-200 bg-slate-50/70 space-y-2 shrink-0">
          <div className="px-2.5 py-2 rounded-lg bg-white border border-slate-200 flex items-center justify-between">
            <div className="overflow-hidden">
              <div className="text-xs font-semibold text-slate-900 truncate">
                {user?.email || "Staff Operator"}
              </div>
              <div className="flex items-center gap-1 mt-0.5">
                <Shield className="w-3 h-3 text-[#0F172A]" />
                <span className="text-[10px] font-mono text-slate-600 uppercase font-semibold tracking-wider">
                  {role || "staff"}
                </span>
              </div>
            </div>
          </div>

          <CrmInstallAppControl />

          <div className="flex items-center gap-1">
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="flex-1 text-center py-1.5 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg transition-colors flex items-center justify-center gap-1"
            >
              Public Site <ExternalLink className="w-3 h-3" />
            </a>
            <button
              onClick={() => void signOut()}
              className="px-3 py-1.5 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1 font-medium"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Overlay Background */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] z-30 md:hidden"
        />
      )}

      {/* Main Content Viewport */}
      <main
        className={`flex-1 w-full max-w-full min-w-0 bg-[#F8FAFC] text-[#172033] ${
          isInbox
            ? "h-[calc(100dvh-61px)] md:h-screen overflow-hidden flex flex-col"
            : "px-3 py-4 sm:px-5 sm:py-5 md:p-6 lg:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] overflow-y-auto"
        }`}
      >
        <Outlet />
      </main>

      <CrmGlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
};
