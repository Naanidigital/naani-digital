import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { crmSupabase } from "@/integrations/supabase/crmClient";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import {
  crmFetchBlogArticles,
  crmFetchBlogCategories,
} from "@/lib/blogApi";
import type { BlogArticle, BlogCategory, BlogPublishStatus } from "@/types/blog";
import { slugify } from "@/lib/seoSlug";
import {
  BookOpen,
  Plus,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  FileCheck2,
  ShieldCheck,
  AlertTriangle,
  Lock,
  ExternalLink,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const CrmBlogListPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useCrmAuth();

  const [articles, setArticles] = useState<BlogArticle[]>([]);
  const [categories, setCategories] = useState<BlogCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  // New Draft Dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createErr, setCreateErr] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [arts, cats] = await Promise.all([
        crmFetchBlogArticles(),
        crmFetchBlogCategories(),
      ]);
      setArticles(arts);
      setCategories(cats);
    } catch (err: any) {
      setError(
        err?.message ||
          "Failed to load blog records from LPBD. Ensure Phase 2 blog migrations have been applied."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const stats = useMemo(
    () => ({
      total: articles.length,
      draft: articles.filter((a) => a.publish_status === "draft").length,
      in_review: articles.filter((a) => a.publish_status === "in_review").length,
      approved: articles.filter((a) => a.publish_status === "approved").length,
      published: articles.filter((a) => a.publish_status === "published").length,
      other: articles.filter((a) =>
        ["publication_failed", "unpublished", "archived"].includes(a.publish_status)
      ).length,
    }),
    [articles]
  );

  const filtered = useMemo(() => {
    return articles.filter((a) => {
      if (statusTab !== "all" && statusTab !== "other" && a.publish_status !== statusTab) {
        return false;
      }
      if (
        statusTab === "other" &&
        !["publication_failed", "unpublished", "archived"].includes(a.publish_status)
      ) {
        return false;
      }
      if (categoryFilter !== "all" && a.category_id !== categoryFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          a.title.toLowerCase().includes(q) ||
          a.slug.toLowerCase().includes(q) ||
          (a.focus_keyword || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [articles, statusTab, categoryFilter, search]);

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    const slug = slugify(newSlug.trim() || title);
    if (!title || !slug) {
      setCreateErr("Title and valid URL slug are required.");
      return;
    }

    setCreating(true);
    setCreateErr(null);
    try {
      const crmDb = crmSupabase as any;
      const { data: created, error: insErr } = await crmDb
        .from("blog_articles")
        .insert({
          title,
          slug,
          seo_title: `${title} | Naani Projects`,
          canonical_url: `https://www.naani.in/blog/${slug}`,
          publish_status: "draft",
          approval_status: "pending",
          created_by: user?.id || null,
        })
        .select("id")
        .single();

      if (insErr) throw insErr;

      await crmDb.from("blog_publication_history").insert({
        article_id: created.id,
        article_slug: slug,
        action: "create_draft",
        from_status: "none",
        to_status: "draft",
        performed_by: user?.id || null,
        performer_email: user?.email || "staff@naani.in",
        reason: "Created new editorial draft in CRM Blog workspace.",
      });

      setCreateOpen(false);
      setNewTitle("");
      setNewSlug("");
      setSlugTouched(false);
      navigate(`/crm/blog/${created.id}`);
    } catch (err: any) {
      setCreateErr(err?.message || "Failed to create draft.");
    } finally {
      setCreating(false);
    }
  };

  const renderStatusBadge = (status: BlogPublishStatus) => {
    switch (status) {
      case "published":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" /> Published
          </span>
        );
      case "draft":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5" /> Draft
          </span>
        );
      case "in_review":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200">
            <FileCheck2 className="w-3.5 h-3.5" /> In Review
          </span>
        );
      case "approved":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200">
            <ShieldCheck className="w-3.5 h-3.5" /> Approved
          </span>
        );
      case "publication_failed":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-600 border border-red-200">
            <AlertTriangle className="w-3.5 h-3.5" /> Publish Failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-[#E2E8F0]">
            <Lock className="w-3.5 h-3.5" /> {status}
          </span>
        );
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-amber-700 font-semibold uppercase tracking-wider mb-1">
            <Sparkles className="w-3.5 h-3.5" /> AI-Assisted Editorial CMS
          </div>
          <h1 className="text-2xl font-bold text-[#172033] flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 text-amber-500" />
            Blog Publishing Workspace
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Review AI-structured drafts, verify internal project/location links &amp; SEO metadata, and approve articles for live publication.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadAll}
            disabled={loading}
            className="border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-100"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => setCreateOpen(true)}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            New Draft
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { key: "all", label: "Total", value: stats.total, color: "text-[#172033]" },
          { key: "draft", label: "Drafts", value: stats.draft, color: "text-amber-700" },
          { key: "in_review", label: "In Review", value: stats.in_review, color: "text-sky-700" },
          { key: "approved", label: "Approved", value: stats.approved, color: "text-purple-700" },
          { key: "published", label: "Published", value: stats.published, color: "text-emerald-700" },
          { key: "other", label: "Unpub / Failed", value: stats.other, color: "text-red-600" },
        ].map((card) => (
          <button
            key={card.key}
            onClick={() => setStatusTab(card.key)}
            className={`text-left p-4 rounded-xl border transition-all ${
              statusTab === card.key
                ? "bg-white border-amber-200 shadow-lg shadow-amber-500/5"
                : "bg-white border-[#E2E8F0] hover:border-[#E2E8F0]"
            }`}
          >
            <div className="text-xs text-[#64748B] font-medium">{card.label}</div>
            <div className={`text-2xl font-bold mt-1 ${card.color}`}>{card.value}</div>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by article title, slug, or focus keyword..."
            className="pl-9 bg-white border-[#E2E8F0] text-[#172033]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-white border border-[#E2E8F0] text-sm text-[#172033] focus:outline-none focus:ring-2 focus:ring-amber-500/40"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>{error}</div>
        </div>
      )}

      {/* Articles Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-[#64748B] text-sm">
            Loading blog articles from LPBD...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <BookOpen className="w-10 h-10 text-slate-600 mx-auto" />
            <p className="text-slate-700 font-medium">No articles match your filters.</p>
            <p className="text-xs text-[#64748B]">
              Create a new draft or ask Antigravity to structure raw content into a draft.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((article) => (
              <div
                key={article.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-100 transition-colors"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {renderStatusBadge(article.publish_status)}
                    {article.category?.name && (
                      <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-[#E2E8F0]">
                        {article.category.name}
                      </span>
                    )}
                    <span className="text-[11px] text-[#64748B] font-mono">
                      /blog/{article.slug}
                    </span>
                  </div>
                  <Link
                    to={`/crm/blog/${article.id}`}
                    className="block text-base font-semibold text-[#172033] hover:text-amber-700 transition-colors truncate"
                  >
                    {article.title}
                  </Link>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
                    <span>{article.reading_time_minutes} min read</span>
                    <span>·</span>
                    <span>
                      Updated {new Date(article.updated_at).toLocaleDateString()}
                    </span>
                    {article.published_at && (
                      <>
                        <span>·</span>
                        <span className="text-emerald-700">
                          Published {new Date(article.published_at).toLocaleDateString()}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {article.publish_status === "published" && (
                    <a
                      href={`/blog/${article.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs border border-[#E2E8F0] text-slate-700 hover:bg-slate-100"
                    >
                      Live <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <Link
                    to={`/crm/blog/${article.id}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-50"
                  >
                    Review &amp; Edit <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Draft Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="bg-white border-[#E2E8F0] text-[#172033]">
          <DialogHeader>
            <DialogTitle>Create New Blog Draft</DialogTitle>
            <DialogDescription className="text-[#64748B] text-xs">
              Starts a new unpublished draft in LPBD. Only explicitly approved articles can be published to Naani.in.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateDraft} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Article Title</label>
              <Input
                value={newTitle}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewTitle(val);
                  if (!slugTouched) setNewSlug(slugify(val));
                }}
                placeholder="e.g., Top 5 Gated Communities in Kokapet Neopolis (2026)"
                className="bg-[#F8FAFC] border-[#E2E8F0] text-[#172033]"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">URL Slug</label>
              <Input
                value={newSlug}
                onChange={(e) => {
                  const val = e.target.value;
                  setSlugTouched(val.trim().length > 0);
                  setNewSlug(slugify(val));
                }}
                placeholder="top-5-gated-communities-kokapet-neopolis"
                className="bg-[#F8FAFC] border-[#E2E8F0] text-[#172033] font-mono text-xs"
                required
              />
            </div>
            {createErr && <p className="text-xs text-red-600">{createErr}</p>}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                className="border-[#E2E8F0] text-[#64748B]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={creating}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold"
              >
                {creating ? "Creating..." : "Create Draft"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
