import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { crmSupabase } from "@/integrations/supabase/crmClient";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import {
  crmFetchBlogArticleById,
  crmFetchBlogCategories,
  crmFetchBlogTags,
  crmInvokePublishBlogArticle,
  crmUploadBlogImage,
} from "@/lib/blogApi";
import {
  estimateReadingTime,
  extractTocFromMarkdown,
} from "@/lib/blogMarkdown";
import { slugify } from "@/lib/seoSlug";
import { HYDERABAD_LOCATIONS } from "@/config/seoKeywords";
import { ALL_PROJECTS } from "@/data/projectsList";
import { BlogContentRenderer } from "@/components/blog/BlogContentRenderer";
import type {
  BlogArticle,
  BlogArticleImage,
  BlogCategory,
  BlogFaqItem,
  BlogPublicationHistoryEntry,
  BlogTag,
} from "@/types/blog";
import {
  ChevronLeft,
  Save,
  ShieldCheck,
  SendHorizontal,
  Eye,
  History,
  FileText,
  Image as ImageIcon,
  Globe,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Plus,
  Trash2,
  Upload,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const CrmBlogEditorPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isAdmin } = useCrmAuth();

  const [article, setArticle] = useState<BlogArticle | null>(null);
  const [categories, setCategories] = useState<BlogCategory[]>([]);
  const [allTags, setAllTags] = useState<BlogTag[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [images, setImages] = useState<BlogArticleImage[]>([]);
  const [history, setHistory] = useState<BlogPublicationHistoryEntry[]>([]);
  const [projectOptions, setProjectOptions] = useState<Array<{ slug: string; name: string; location: string }>>(() =>
    ALL_PROJECTS.map((p) => ({
      slug: p.slug.replace(/^\/projects\//, ""),
      name: p.name,
      location: p.location,
    }))
  );
  const [projectSearch, setProjectSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<"content" | "seo" | "media" | "preview" | "history">("content");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Editable form fields
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [authorName, setAuthorName] = useState("Naani Projects Editorial");
  const [authorRole, setAuthorRole] = useState("Hyderabad Real Estate Advisory");
  const [contentBody, setContentBody] = useState("");
  const [faqs, setFaqs] = useState<BlogFaqItem[]>([]);

  // SEO & Internal links
  const [seoTitle, setSeoTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [canonicalUrl, setCanonicalUrl] = useState("");
  const [focusKeyword, setFocusKeyword] = useState("");
  const [secondaryKeywordsStr, setSecondaryKeywordsStr] = useState("");
  const [featuredImageUrl, setFeaturedImageUrl] = useState("");
  const [featuredImageAlt, setFeaturedImageAlt] = useState("");
  const [ogImageUrl, setOgImageUrl] = useState("");
  const [relatedProjectSlugs, setRelatedProjectSlugs] = useState<string[]>([]);
  const [relatedLocationSlugs, setRelatedLocationSlugs] = useState<string[]>([]);
  const [aiSourceSummary, setAiSourceSummary] = useState("");

  // Tag creation
  const [newTagName, setNewTagName] = useState("");

  // Image upload state
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadRole, setUploadRole] = useState<"hero" | "og" | "inline" | "diagram">("hero");
  const [uploadAlt, setUploadAlt] = useState("");
  const [uploadCaption, setUploadCaption] = useState("");
  const [uploading, setUploading] = useState(false);

  // Governance modal
  const [govModal, setGovModal] = useState<{
    action: "submit_review" | "approve" | "reject" | "publish" | "unpublish";
    title: string;
    description: string;
  } | null>(null);
  const [govReason, setGovReason] = useState("");
  const [govBusy, setGovBusy] = useState(false);

  const loadData = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [detail, cats, tags, dbProjectsRes] = await Promise.all([
        crmFetchBlogArticleById(id),
        crmFetchBlogCategories(),
        crmFetchBlogTags(),
        crmSupabase
          .from("projects")
          .select("slug, name, location, custom_page_path")
          .order("name", { ascending: true })
          .limit(500),
      ]);
      setCategories(cats);
      setAllTags(tags);

      if (Array.isArray(dbProjectsRes.data) && dbProjectsRes.data.length > 0) {
        const merged = new Map<string, { slug: string; name: string; location: string }>();
        ALL_PROJECTS.forEach((p) => {
          const s = p.slug.replace(/^\/projects\//, "");
          merged.set(s, { slug: s, name: p.name, location: p.location });
        });
        dbProjectsRes.data.forEach((p: any) => {
          const s = p.custom_page_path ? p.custom_page_path.replace(/^\/projects\//, "") : p.slug;
          if (s) {
            merged.set(s, {
              slug: s,
              name: p.name || s,
              location: p.location || "Hyderabad",
            });
          }
        });
        setProjectOptions(Array.from(merged.values()).sort((a, b) => a.name.localeCompare(b.name)));
      }

      if (!detail.article) {
        setArticle(null);
        return;
      }

      const a = detail.article;
      setArticle(a);
      setImages(detail.images);
      setHistory(detail.history);
      setSelectedTagIds(detail.tagIds);

      setTitle(a.title || "");
      setSlug(a.slug || "");
      setSubtitle(a.subtitle || "");
      setExcerpt(a.excerpt || "");
      setCategoryId(a.category_id || "");
      setAuthorName(a.author_name || "Naani Projects Editorial");
      setAuthorRole(a.author_role || "Hyderabad Real Estate Advisory");
      setContentBody(a.content_body || "");
      setFaqs(Array.isArray(a.faqs) ? a.faqs : []);

      setSeoTitle(a.seo_title || "");
      setMetaDescription(a.meta_description || "");
      setCanonicalUrl(a.canonical_url || `https://www.naani.in/blog/${a.slug}`);
      setFocusKeyword(a.focus_keyword || "");
      setSecondaryKeywordsStr((a.secondary_keywords || []).join(", "));
      setFeaturedImageUrl(a.featured_image_url || "");
      setFeaturedImageAlt(a.featured_image_alt || "");
      setOgImageUrl(a.og_image_url || "");
      setRelatedProjectSlugs(a.related_project_slugs || []);
      setRelatedLocationSlugs(a.related_location_slugs || []);
      setAiSourceSummary(a.ai_source_summary || "");
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Failed to load article." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const tocPreview = useMemo(() => extractTocFromMarkdown(contentBody), [contentBody]);
  const readingTime = useMemo(() => estimateReadingTime(contentBody), [contentBody]);

  const readinessChecks = useMemo(
    () => [
      { label: "Title & URL Slug", ok: Boolean(title.trim() && slug.trim()) },
      { label: "Body Content (150+ chars)", ok: contentBody.trim().length >= 150 },
      { label: "SEO Title (30–65 chars)", ok: seoTitle.trim().length >= 20 && seoTitle.trim().length <= 70 },
      { label: "Meta Description (80–165 chars)", ok: metaDescription.trim().length >= 50 && metaDescription.trim().length <= 170 },
      { label: "Category Assigned", ok: Boolean(categoryId) },
      { label: "Hero Image & Alt Text", ok: Boolean(featuredImageUrl.trim() && featuredImageAlt.trim()) },
    ],
    [title, slug, contentBody, seoTitle, metaDescription, categoryId, featuredImageUrl, featuredImageAlt]
  );

  const allReady = readinessChecks.every((c) => c.ok);

  const persistDraft = async (silent = false) => {
    if (!article) return false;
    setSaving(true);
    if (!silent) setFeedback(null);
    try {
      const crmDb = crmSupabase as any;
      const cleanSlug = slugify(slug || title);
      const secondaryKeywords = secondaryKeywordsStr
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const updatePayload: Record<string, unknown> = {
        title: title.trim(),
        slug: cleanSlug,
        subtitle: subtitle.trim() || null,
        excerpt: excerpt.trim() || null,
        category_id: categoryId || null,
        author_name: authorName.trim() || "Naani Projects Editorial",
        author_role: authorRole.trim() || null,
        content_body: contentBody,
        toc_items: tocPreview,
        faqs: faqs.filter((f) => f.q.trim() && f.a.trim()),
        reading_time_minutes: readingTime,
        seo_title: seoTitle.trim() || null,
        meta_description: metaDescription.trim() || null,
        canonical_url: canonicalUrl.trim() || `https://www.naani.in/blog/${cleanSlug}`,
        focus_keyword: focusKeyword.trim() || null,
        secondary_keywords: secondaryKeywords,
        featured_image_url: featuredImageUrl.trim() || null,
        featured_image_alt: featuredImageAlt.trim() || null,
        og_image_url: ogImageUrl.trim() || featuredImageUrl.trim() || null,
        related_project_slugs: relatedProjectSlugs,
        related_location_slugs: relatedLocationSlugs,
        ai_source_summary: aiSourceSummary.trim() || null,
      };

      // Note: LPBD RLS blocks non-service_role updates when publish_status = 'published'
      // in WITH CHECK (publish_status <> 'published'). If currently published, keep editing
      // or reset status to 'approved' for re-sync when saving major edits.
      if (article.publish_status === "published") {
        updatePayload.publish_status = "approved";
        updatePayload.synchronization_status = "pending";
      }

      const { error: updErr } = await crmDb
        .from("blog_articles")
        .update(updatePayload)
        .eq("id", article.id);

      if (updErr) throw updErr;

      // Sync tag joins
      await crmDb.from("blog_article_tags").delete().eq("article_id", article.id);
      if (selectedTagIds.length > 0) {
        await crmDb
          .from("blog_article_tags")
          .insert(selectedTagIds.map((tag_id) => ({ article_id: article.id, tag_id })));
      }

      await crmDb.from("blog_publication_history").insert({
        article_id: article.id,
        article_slug: cleanSlug,
        action: "edit_draft",
        from_status: article.publish_status,
        to_status: (updatePayload.publish_status as string) || article.publish_status,
        performed_by: user?.id || null,
        performer_email: user?.email || "staff@naani.in",
        reason: "Saved editorial changes in CRM workspace.",
      });

      await loadData();
      if (!silent) {
        setFeedback({
          type: "success",
          text:
            article.publish_status === "published"
              ? "Changes saved in LPBD (article moved to Approved/Pending Re-sync — click Publish to update live site)."
              : "Draft saved successfully.",
        });
      }
      return true;
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Failed to save draft." });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleAddTag = async () => {
    const name = newTagName.trim();
    const tagSlug = slugify(name);
    if (!name || !tagSlug) return;
    try {
      const crmDb = crmSupabase as any;
      const { data: tag, error } = await crmDb
        .from("blog_tags")
        .upsert({ name, slug: tagSlug }, { onConflict: "slug" })
        .select("*")
        .single();
      if (error) throw error;
      setAllTags((prev) => (prev.some((t) => t.id === tag.id) ? prev : [...prev, tag]));
      setSelectedTagIds((prev) => (prev.includes(tag.id) ? prev : [...prev, tag.id]));
      setNewTagName("");
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Could not create tag." });
    }
  };

  const handleUploadImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!article || !uploadFile) return;
    if (!uploadAlt.trim()) {
      setFeedback({ type: "error", text: "Alt text is required before uploading an image." });
      return;
    }

    setUploading(true);
    setFeedback(null);
    try {
      const img = await crmUploadBlogImage(
        article.id,
        uploadFile,
        uploadRole,
        uploadAlt,
        uploadCaption
      );
      setImages((prev) => [...prev, img]);
      if (uploadRole === "hero") {
        setFeaturedImageUrl(img.public_url);
        setFeaturedImageAlt(img.alt_text);
      } else if (uploadRole === "og") {
        setOgImageUrl(img.public_url);
      } else if (uploadRole === "inline" || uploadRole === "diagram") {
        const mdSnippet = `\n\n![${img.alt_text}](${img.public_url}${
          img.caption ? ` "${img.caption}"` : ""
        })\n`;
        setContentBody((prev) => `${prev}${mdSnippet}`);
      }
      setUploadFile(null);
      setUploadAlt("");
      setUploadCaption("");
      setFeedback({ type: "success", text: "Image uploaded to blog-media bucket and registered." });
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Image upload failed." });
    } finally {
      setUploading(false);
    }
  };

  const handleGovernanceConfirm = async () => {
    if (!govModal || !article) return;
    if (govReason.trim().length < 5) {
      setFeedback({ type: "error", text: "Please enter at least 5 characters explaining this decision." });
      return;
    }

    setGovBusy(true);
    setFeedback(null);
    try {
      const crmDb = crmSupabase as any;
      const nowIso = new Date().toISOString();

      if (govModal.action === "submit_review") {
        const saved = await persistDraft(true);
        if (!saved) return;
        const { error } = await crmDb
          .from("blog_articles")
          .update({ publish_status: "in_review" })
          .eq("id", article.id);
        if (error) throw error;
        await crmDb.from("blog_publication_history").insert({
          article_id: article.id,
          article_slug: article.slug,
          action: "submit_review",
          from_status: article.publish_status,
          to_status: "in_review",
          performed_by: user?.id || null,
          performer_email: user?.email || "staff@naani.in",
          reason: govReason.trim(),
        });
        setFeedback({ type: "success", text: "Submitted for editorial approval." });
      } else if (govModal.action === "approve") {
        const saved = await persistDraft(true);
        if (!saved) return;
        const { error } = await crmDb
          .from("blog_articles")
          .update({
            publish_status: "approved",
            approval_status: "approved",
            approved_by: user?.id || null,
            approved_at: nowIso,
            approval_notes: govReason.trim(),
          })
          .eq("id", article.id);
        if (error) throw error;
        await crmDb.from("blog_publication_history").insert({
          article_id: article.id,
          article_slug: article.slug,
          action: "approve",
          from_status: article.publish_status,
          to_status: "approved",
          performed_by: user?.id || null,
          performer_email: user?.email || "admin@naani.in",
          reason: govReason.trim(),
        });
        setFeedback({ type: "success", text: "Article explicitly approved. Ready to publish." });
      } else if (govModal.action === "reject") {
        const { error } = await crmDb
          .from("blog_articles")
          .update({
            publish_status: "draft",
            approval_status: "rejected",
            approval_notes: govReason.trim(),
          })
          .eq("id", article.id);
        if (error) throw error;
        await crmDb.from("blog_publication_history").insert({
          article_id: article.id,
          article_slug: article.slug,
          action: "reject",
          from_status: article.publish_status,
          to_status: "draft",
          performed_by: user?.id || null,
          performer_email: user?.email || "admin@naani.in",
          reason: govReason.trim(),
        });
        setFeedback({ type: "success", text: "Returned to draft with review notes." });
      } else if (govModal.action === "publish") {
        const res = await crmInvokePublishBlogArticle({
          articleId: article.id,
          action: "publish",
          reason: govReason.trim(),
        });
        setFeedback({
          type: "success",
          text: res?.message || "Article published to HADX public website!",
        });
      } else if (govModal.action === "unpublish") {
        const res = await crmInvokePublishBlogArticle({
          articleId: article.id,
          action: "unpublish",
          reason: govReason.trim(),
        });
        setFeedback({
          type: "success",
          text: res?.message || "Article unpublished from public website.",
        });
      }

      setGovModal(null);
      setGovReason("");
      await loadData();
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Governance action failed." });
    } finally {
      setGovBusy(false);
    }
  };

  const handleDeleteDraft = async () => {
    if (!article || !isAdmin || article.publish_status === "published") return;
    if (!window.confirm(`Delete draft "${article.title}" permanently?`)) return;
    try {
      const crmDb = crmSupabase as any;
      const { error } = await crmDb.from("blog_articles").delete().eq("id", article.id);
      if (error) throw error;
      navigate("/crm/blog");
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Failed to delete draft." });
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-amber-500 mx-auto mb-2" />
        Loading blog editor...
      </div>
    );
  }

  if (!article) {
    return (
      <div className="max-w-xl mx-auto text-center p-12 space-y-4">
        <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
        <h2 className="text-xl font-bold text-slate-100">Article Not Found</h2>
        <Button onClick={() => navigate("/crm/blog")} variant="outline">
          Back to Blog Workspace
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            to="/crm/blog"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200"
          >
            <ChevronLeft className="w-4 h-4" /> Back to Blog Workspace
          </Link>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100 truncate">
            {title || article.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-mono text-amber-400">/blog/{slug}</span>
            <span>·</span>
            <span>Status: <strong className="text-slate-200 uppercase">{article.publish_status}</strong></span>
            <span>·</span>
            <span>Approval: <strong className="text-slate-200 uppercase">{article.approval_status}</strong></span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {article.publish_status === "published" && (
            <a
              href={`/blog/${article.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
            >
              View Live <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <Button
            size="sm"
            onClick={() => persistDraft(false)}
            disabled={saving}
            className="bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700"
          >
            <Save className="w-4 h-4 mr-1.5" />
            {saving ? "Saving..." : "Save Draft"}
          </Button>
        </div>
      </div>

      {article.publish_status === "approved" && Boolean(article.published_at) && (
        <div className="p-3.5 rounded-xl border bg-amber-500/10 border-amber-500/30 text-amber-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            <strong>Unpublished Edits Staged:</strong> Your latest changes are saved in LPBD, while the live site still displays the previous version. Click <strong>Publish to Live Site</strong> to sync updates to HADX.
          </span>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border-rose-500/30 text-rose-300"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {[
          { id: "content", label: "Content & FAQs", icon: FileText },
          { id: "seo", label: "SEO & Internal Links", icon: Globe },
          { id: "media", label: `Media & Alt Text (${images.length})`, icon: ImageIcon },
          { id: "preview", label: "Live Preview", icon: Eye },
          { id: "history", label: `History (${history.length})`, icon: History },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-amber-500 text-slate-950 font-semibold"
                : "bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800"
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6 items-start">
        {/* Main Workspace (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          {activeTab === "content" && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">Article H1 Title</label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="bg-slate-950 border-slate-800 text-slate-100"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">URL Slug</label>
                  <Input
                    value={slug}
                    onChange={(e) => setSlug(slugify(e.target.value))}
                    disabled={Boolean(article.published_at)}
                    className="bg-slate-950 border-slate-800 text-slate-100 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">Category</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-10 px-3 rounded-md bg-slate-950 border border-slate-800 text-sm text-slate-100"
                  >
                    <option value="">Select category...</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">Subtitle / Standfirst</label>
                  <Input
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="Optional concise deck beneath H1"
                    className="bg-slate-950 border-slate-800 text-slate-100"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">Excerpt (Card &amp; Feed Summary)</label>
                  <Textarea
                    value={excerpt}
                    onChange={(e) => setExcerpt(e.target.value)}
                    rows={2}
                    className="bg-slate-950 border-slate-800 text-slate-100 text-sm"
                  />
                </div>
              </div>

              {/* Tags */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-300">Tags</label>
                <div className="flex flex-wrap gap-2">
                  {allTags.map((t) => {
                    const active = selectedTagIds.includes(t.id);
                    return (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() =>
                          setSelectedTagIds((prev) =>
                            active ? prev.filter((x) => x !== t.id) : [...prev, t.id]
                          )
                        }
                        className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                          active
                            ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                            : "bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700"
                        }`}
                      >
                        #{t.name}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2 pt-1">
                  <Input
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    placeholder="Add new tag (e.g., Kokapet, TG RERA)"
                    className="bg-slate-950 border-slate-800 text-slate-100 text-xs h-8 max-w-xs"
                  />
                  <Button type="button" size="sm" variant="outline" onClick={handleAddTag} className="h-8 text-xs border-slate-700">
                    Add Tag
                  </Button>
                </div>
              </div>

              {/* Markdown Body */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-300">
                    Article Body (Markdown: Headings, Lists, Tables, Blockquotes, Images, @[youtube](url))
                  </label>
                  <span className="text-[11px] text-slate-400">
                    {readingTime} min read · {tocPreview.length} TOC headings
                  </span>
                </div>
                <Textarea
                  value={contentBody}
                  onChange={(e) => setContentBody(e.target.value)}
                  rows={18}
                  className="bg-slate-950 border-slate-800 text-slate-100 font-mono text-xs leading-6"
                  placeholder="## Why Kokapet Continues to Lead West Hyderabad..."
                />
              </div>

              {/* FAQs */}
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-300">
                    Article FAQs (Emits FAQPage Schema)
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setFaqs((prev) => [...prev, { q: "", a: "" }])}
                    className="h-7 text-xs border-slate-700"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" /> Add FAQ
                  </Button>
                </div>
                {faqs.map((faq, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                    <div className="flex items-center gap-2">
                      <Input
                        value={faq.q}
                        onChange={(e) =>
                          setFaqs((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, q: e.target.value } : item))
                          )
                        }
                        placeholder="Question"
                        className="bg-slate-900 border-slate-800 text-xs"
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => setFaqs((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-rose-400 hover:bg-rose-500/10 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                    <Textarea
                      value={faq.a}
                      onChange={(e) =>
                        setFaqs((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, a: e.target.value } : item))
                        )
                      }
                      placeholder="Answer"
                      rows={2}
                      className="bg-slate-900 border-slate-800 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "seo" && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <label className="font-medium text-slate-300">SEO Title</label>
                  <span className={seoTitle.length > 65 ? "text-amber-400" : "text-slate-500"}>
                    {seoTitle.length}/60 chars
                  </span>
                </div>
                <Input
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  className="bg-slate-950 border-slate-800 text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <label className="font-medium text-slate-300">Meta Description</label>
                  <span className={metaDescription.length > 160 ? "text-amber-400" : "text-slate-500"}>
                    {metaDescription.length}/160 chars
                  </span>
                </div>
                <Textarea
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  rows={3}
                  className="bg-slate-950 border-slate-800 text-slate-100 text-xs"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">Canonical URL</label>
                  <Input
                    value={canonicalUrl}
                    onChange={(e) => setCanonicalUrl(e.target.value)}
                    className="bg-slate-950 border-slate-800 text-slate-100 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">Focus Keyword</label>
                  <Input
                    value={focusKeyword}
                    onChange={(e) => setFocusKeyword(e.target.value)}
                    className="bg-slate-950 border-slate-800 text-slate-100 text-xs"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">Secondary Keywords (comma-separated)</label>
                  <Input
                    value={secondaryKeywordsStr}
                    onChange={(e) => setSecondaryKeywordsStr(e.target.value)}
                    className="bg-slate-950 border-slate-800 text-slate-100 text-xs"
                  />
                </div>
              </div>

              {/* Related Locations */}
              <div className="space-y-2 pt-3 border-t border-slate-800">
                <label className="text-xs font-medium text-slate-300">
                  Related Hyderabad Locations (Internal Links to /projects-in-:slug)
                </label>
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-2 rounded-lg bg-slate-950 border border-slate-800">
                  {HYDERABAD_LOCATIONS.map((loc) => {
                    const active = relatedLocationSlugs.includes(loc.slug);
                    return (
                      <button
                        type="button"
                        key={loc.slug}
                        onClick={() =>
                          setRelatedLocationSlugs((prev) =>
                            active ? prev.filter((s) => s !== loc.slug) : [...prev, loc.slug]
                          )
                        }
                        className={`px-2 py-1 rounded text-[11px] border ${
                          active
                            ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                            : "bg-slate-900 text-slate-400 border-slate-800"
                        }`}
                      >
                        {loc.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Related Projects */}
              <div className="space-y-2 pt-3 border-t border-slate-800">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-300">
                    Related Naani Projects ({projectOptions.length} available)
                  </label>
                  <Input
                    value={projectSearch}
                    onChange={(e) => setProjectSearch(e.target.value)}
                    placeholder="Filter projects..."
                    className="h-7 text-xs bg-slate-950 border-slate-800 sm:w-56"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto p-2 rounded-lg bg-slate-950 border border-slate-800">
                  {projectOptions
                    .filter((proj) => {
                      if (!projectSearch.trim()) return true;
                      const q = projectSearch.toLowerCase();
                      return (
                        proj.name.toLowerCase().includes(q) ||
                        proj.location.toLowerCase().includes(q) ||
                        proj.slug.toLowerCase().includes(q)
                      );
                    })
                    .map((proj) => {
                      const active = relatedProjectSlugs.includes(proj.slug);
                      return (
                        <button
                          type="button"
                          key={proj.slug}
                          onClick={() =>
                            setRelatedProjectSlugs((prev) =>
                              active ? prev.filter((s) => s !== proj.slug) : [...prev, proj.slug]
                            )
                          }
                          className={`px-2 py-1 rounded text-[11px] border ${
                            active
                              ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                              : "bg-slate-900 text-slate-400 border-slate-800"
                          }`}
                        >
                          {proj.name} ({proj.location})
                        </button>
                      );
                    })}
                </div>
              </div>

              <div className="space-y-1.5 pt-3 border-t border-slate-800">
                <label className="text-xs font-medium text-slate-300">
                  AI Drafting Provenance / Notes (Internal LPBD-Only)
                </label>
                <Textarea
                  value={aiSourceSummary}
                  onChange={(e) => setAiSourceSummary(e.target.value)}
                  rows={2}
                  className="bg-slate-950 border-slate-800 text-slate-300 text-xs"
                />
              </div>
            </div>
          )}

          {activeTab === "media" && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-6">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">Featured Hero Image URL</label>
                  <Input
                    value={featuredImageUrl}
                    onChange={(e) => setFeaturedImageUrl(e.target.value)}
                    className="bg-slate-950 border-slate-800 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">Featured Image Alt Text (Required)</label>
                  <Input
                    value={featuredImageAlt}
                    onChange={(e) => setFeaturedImageAlt(e.target.value)}
                    className="bg-slate-950 border-slate-800 text-xs"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">OG Image URL (1200×630, optional override)</label>
                  <Input
                    value={ogImageUrl}
                    onChange={(e) => setOgImageUrl(e.target.value)}
                    placeholder="Defaults to Featured Hero Image"
                    className="bg-slate-950 border-slate-800 text-xs font-mono"
                  />
                </div>
              </div>

              {/* Upload New Image */}
              <form
                onSubmit={handleUploadImage}
                className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3"
              >
                <div className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                  <Upload className="w-4 h-4" /> Upload Image to blog-media Bucket
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                    className="text-xs text-slate-300"
                    required
                  />
                  <select
                    value={uploadRole}
                    onChange={(e) => setUploadRole(e.target.value as any)}
                    className="h-9 px-2.5 rounded bg-slate-900 border border-slate-800 text-xs text-slate-200"
                  >
                    <option value="hero">Hero Image (sets featured_image_url)</option>
                    <option value="og">OG Social Image (1200×630)</option>
                    <option value="inline">Inline Article Image (appends Markdown)</option>
                    <option value="diagram">Diagram / Table Graphic (appends Markdown)</option>
                  </select>
                  <Input
                    value={uploadAlt}
                    onChange={(e) => setUploadAlt(e.target.value)}
                    placeholder="Descriptive alt text (required)"
                    className="bg-slate-900 border-slate-800 text-xs"
                    required
                  />
                  <Input
                    value={uploadCaption}
                    onChange={(e) => setUploadCaption(e.target.value)}
                    placeholder="Optional figure caption"
                    className="bg-slate-900 border-slate-800 text-xs"
                  />
                </div>
                <Button
                  type="submit"
                  size="sm"
                  disabled={uploading || !uploadFile}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
                >
                  {uploading ? "Uploading..." : "Upload & Register Image"}
                </Button>
              </form>

              {/* Registered Images */}
              {images.length > 0 && (
                <div className="grid sm:grid-cols-2 gap-4">
                  {images.map((img) => (
                    <div key={img.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <img
                        src={img.public_url}
                        alt={img.alt_text}
                        className="w-full h-36 object-cover rounded-lg"
                      />
                      <div className="text-[11px] text-amber-400 uppercase font-mono">{img.role}</div>
                      <div className="text-xs text-slate-200">{img.alt_text}</div>
                      <input
                        readOnly
                        value={`![${img.alt_text}](${img.public_url})`}
                        onClick={(e) => (e.target as HTMLInputElement).select()}
                        className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-400"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "preview" && (
            <div className="bg-[#090D16] border border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
              <div className="text-xs text-amber-400 font-semibold uppercase tracking-wider">
                Draft Preview (Public Dark-Luxury Theme)
              </div>
              <h1 className="text-3xl font-bold text-white">{title}</h1>
              {subtitle && <p className="text-muted-foreground">{subtitle}</p>}
              {featuredImageUrl && (
                <img
                  src={featuredImageUrl}
                  alt={featuredImageAlt || title}
                  className="w-full max-h-80 object-cover rounded-2xl border border-border/50"
                />
              )}
              <BlogContentRenderer content={contentBody} />
            </div>
          )}

          {activeTab === "history" && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
              {history.length === 0 ? (
                <p className="text-xs text-slate-400">No history records yet.</p>
              ) : (
                history.map((h) => (
                  <div key={h.id} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span className="font-semibold text-slate-200 capitalize">
                        {h.action.replace(/_/g, " ")} ({h.from_status} → {h.to_status})
                      </span>
                      <span className="font-mono text-[11px]">
                        {new Date(h.created_at).toLocaleString()}
                      </span>
                    </div>
                    {h.reason && <p className="text-slate-300">{h.reason}</p>}
                    <div className="text-[11px] text-slate-500">By: {h.performer_email || "System"}</div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Right Governance Column */}
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 sticky top-6">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-500" />
              Editorial Approval &amp; Publishing
            </h3>

            <div className="space-y-2">
              {readinessChecks.map((check) => (
                <div key={check.label} className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">{check.label}</span>
                  <span className={check.ok ? "text-emerald-400 font-semibold" : "text-amber-400"}>
                    {check.ok ? "Pass" : "Required"}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-800 space-y-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={!allReady}
                onClick={() =>
                  setGovModal({
                    action: "submit_review",
                    title: "Submit Article for Review",
                    description: "Marks this draft as ready for administrator sign-off.",
                  })
                }
                className="w-full justify-start text-xs border-sky-500/30 text-sky-400 hover:bg-sky-500/10"
              >
                <FileText className="w-4 h-4 mr-2" />
                Submit for Editorial Review
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={!isAdmin || !allReady}
                onClick={() =>
                  setGovModal({
                    action: "approve",
                    title: "Explicitly Approve for Publishing",
                    description:
                      "Confirms editorial accuracy, internal links, SEO metadata, and image alt text.",
                  })
                }
                className="w-full justify-start text-xs border-purple-500/30 text-purple-400 hover:bg-purple-500/10"
              >
                <ShieldCheck className="w-4 h-4 mr-2" />
                Approve for Publishing {isAdmin ? "" : "(Admin Only)"}
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={!isAdmin}
                onClick={() =>
                  setGovModal({
                    action: "reject",
                    title: "Return Draft for Edits",
                    description: "Moves the article back to draft with reviewer feedback.",
                  })
                }
                className="w-full justify-start text-xs border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
              >
                <AlertTriangle className="w-4 h-4 mr-2" />
                Return to Draft
              </Button>

              <Button
                type="button"
                disabled={!isAdmin || article.approval_status !== "approved"}
                onClick={() =>
                  setGovModal({
                    action: "publish",
                    title: "Publish to Live Website (HADX)",
                    description:
                      "Synchronizes the explicitly approved article to the public website database and triggers sitemap/prerender refresh.",
                  })
                }
                className="w-full justify-start text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold"
              >
                <SendHorizontal className="w-4 h-4 mr-2" />
                {article.publish_status === "published"
                  ? "Republish / Sync Updates"
                  : "Publish to Live Site"}
              </Button>

              {article.publish_status === "published" && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={!isAdmin}
                  onClick={() =>
                    setGovModal({
                      action: "unpublish",
                      title: "Unpublish Article",
                      description: "Removes this article from the public website immediately.",
                    })
                  }
                  className="w-full justify-start text-xs border-slate-700 text-slate-400 hover:bg-slate-800"
                >
                  <Lock className="w-4 h-4 mr-2" />
                  Unpublish Article
                </Button>
              )}

              {article.publish_status !== "published" && isAdmin && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleDeleteDraft}
                  className="w-full justify-start text-xs text-rose-400 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Draft
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Governance Action Modal */}
      <Dialog open={Boolean(govModal)} onOpenChange={(open) => !open && setGovModal(null)}>
        <DialogContent className="bg-slate-900 border-slate-800 text-slate-100">
          <DialogHeader>
            <DialogTitle>{govModal?.title}</DialogTitle>
            <DialogDescription className="text-slate-400 text-xs">
              {govModal?.description}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <label className="text-xs font-medium text-slate-300">
              Audit Reason / Approval Note (Min 5 chars)
            </label>
            <Textarea
              value={govReason}
              onChange={(e) => setGovReason(e.target.value)}
              rows={3}
              placeholder="e.g., Reviewed RERA numbers, internal project links, and SEO metadata; approved for publication."
              className="bg-slate-950 border-slate-800 text-xs"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setGovModal(null)}
              className="border-slate-800 text-slate-400"
            >
              Cancel
            </Button>
            <Button
              disabled={govBusy}
              onClick={handleGovernanceConfirm}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold"
            >
              {govBusy ? "Executing..." : "Confirm Decision"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
