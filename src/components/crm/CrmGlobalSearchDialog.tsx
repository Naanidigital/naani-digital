import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BadgeIndianRupee,
  Building2,
  CalendarClock,
  Loader2,
  MapPin,
  Paintbrush,
  Search,
  User,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  EMPTY_GLOBAL_SEARCH_RESULTS,
  executeCrmGlobalSearch,
  type GlobalSearchEntityKind,
  type GlobalSearchItem,
  type GlobalSearchResults,
} from "@/lib/crmGlobalSearchService";

interface CrmGlobalSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const GROUP_META: Array<{
  key: keyof GlobalSearchResults;
  kind: GlobalSearchEntityKind;
  label: string;
  icon: React.ElementType;
  tone: string;
}> = [
  { key: "leads", kind: "lead", label: "Leads", icon: User, tone: "text-blue-700 bg-blue-50 border-blue-200" },
  {
    key: "properties",
    kind: "property",
    label: "Properties",
    icon: Building2,
    tone: "text-amber-800 bg-amber-50 border-amber-200",
  },
  {
    key: "siteVisits",
    kind: "site_visit",
    label: "Site Visits",
    icon: MapPin,
    tone: "text-purple-700 bg-purple-50 border-purple-200",
  },
  {
    key: "followUps",
    kind: "follow_up",
    label: "Follow-ups",
    icon: CalendarClock,
    tone: "text-sky-700 bg-sky-50 border-sky-200",
  },
  {
    key: "bookings",
    kind: "booking",
    label: "Bookings & Deals",
    icon: BadgeIndianRupee,
    tone: "text-emerald-700 bg-emerald-50 border-emerald-200",
  },
  {
    key: "interiors",
    kind: "interior",
    label: "Interiors",
    icon: Paintbrush,
    tone: "text-indigo-700 bg-indigo-50 border-indigo-200",
  },
];

export const CrmGlobalSearchDialog: React.FC<CrmGlobalSearchDialogProps> = ({
  open,
  onOpenChange,
}) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<GlobalSearchResults>(EMPTY_GLOBAL_SEARCH_RESULTS);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults(EMPTY_GLOBAL_SEARCH_RESULTS);
      setActiveIndex(0);
      return;
    }
  }, [open]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < 2) {
      setResults(EMPTY_GLOBAL_SEARCH_RESULTS);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    const timer = setTimeout(() => {
      executeCrmGlobalSearch(trimmed)
        .then((res) => {
          if (!active) return;
          setResults(res);
          setActiveIndex(0);
        })
        .catch(() => {
          if (active) setResults(EMPTY_GLOBAL_SEARCH_RESULTS);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, open]);

  const flatItems = useMemo<GlobalSearchItem[]>(() => {
    return GROUP_META.flatMap((g) => results[g.key]);
  }, [results]);

  const handleSelect = (item: GlobalSearchItem) => {
    onOpenChange(false);
    navigate(item.to);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (flatItems.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = flatItems[activeIndex] || flatItems[0];
      if (target) handleSelect(target);
    }
  };

  let runningIndex = -1;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-white border-[#E2E8F0] text-[#172033] max-w-2xl p-0 gap-0 overflow-hidden shadow-xl">
        <DialogHeader className="sr-only">
          <DialogTitle>Search CRM</DialogTitle>
          <DialogDescription>
            Search across customer leads, phone numbers, properties, follow-ups, site visits, bookings, and interiors.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <Search className="w-4 h-4 text-[#64748B] shrink-0" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search customer name, phone, project, follow-up, booking ref..."
            className="border-0 bg-transparent shadow-none focus-visible:ring-0 px-0 h-8 text-sm text-[#172033] placeholder:text-[#64748B]"
          />
          {loading && <Loader2 className="w-4 h-4 animate-spin text-amber-600 shrink-0" />}
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="p-1 rounded-md text-[#64748B] hover:text-[#172033] hover:bg-slate-200/60"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="max-h-[65dvh] overflow-y-auto p-3 space-y-4">
          {query.trim().length < 2 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-[#172033]">Jump directly to any CRM record</p>
              <p className="text-xs text-[#64748B]">
                Type at least 2 characters — customer name, mobile number, property name, booking ID, or visit project.
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2 text-[11px] text-[#64748B]">
                <span className="px-2 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0]">↑ ↓ Navigate</span>
                <span className="px-2 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0]">Enter Open</span>
                <span className="px-2 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0]">Esc Close</span>
              </div>
            </div>
          ) : loading && flatItems.length === 0 ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#64748B]">
              <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
              Searching connected CRM modules...
            </div>
          ) : flatItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#64748B]">
              No matching leads, properties, follow-ups, visits, bookings, or interiors for &ldquo;{query.trim()}&rdquo;.
            </div>
          ) : (
            GROUP_META.map((group) => {
              const items = results[group.key];
              if (items.length === 0) return null;
              const Icon = group.icon;
              return (
                <div key={group.key} className="space-y-1.5">
                  <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[#64748B] flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Icon className="w-3 h-3" />
                      {group.label}
                    </span>
                    <span>{items.length}</span>
                  </div>
                  <div className="space-y-1">
                    {items.map((item) => {
                      runningIndex += 1;
                      const isActive = runningIndex === activeIndex;
                      return (
                        <button
                          key={`${item.kind}-${item.id}`}
                          type="button"
                          onClick={() => handleSelect(item)}
                          className={`w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-3 ${
                            isActive
                              ? "bg-slate-900 text-white border-slate-900"
                              : "bg-[#F8FAFC] border-[#E2E8F0] hover:bg-slate-100 text-[#172033]"
                          }`}
                        >
                          <div className="min-w-0">
                            <div
                              className={`text-xs font-semibold truncate ${
                                isActive ? "text-white" : "text-[#172033]"
                              }`}
                            >
                              {item.title}
                            </div>
                            {item.subtitle && (
                              <div
                                className={`text-[11px] truncate mt-0.5 ${
                                  isActive ? "text-slate-300" : "text-[#64748B]"
                                }`}
                              >
                                {item.subtitle}
                              </div>
                            )}
                          </div>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded border uppercase font-semibold shrink-0 ${
                              isActive
                                ? "bg-white/10 text-white border-white/20"
                                : group.tone
                            }`}
                          >
                            {item.badge}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
