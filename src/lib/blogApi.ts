import { createClient } from "@supabase/supabase-js";
import { crmSupabase } from "@/integrations/supabase/crmClient";
import type {
  BlogArticle,
  BlogArticleImage,
  BlogCategory,
  BlogPublicationHistoryEntry,
  BlogTag,
} from "@/types/blog";

// Sessionless public-read client targeting published-only mirror tables (public_blog_*)
// on LPBD (lpbdwmpglwdedqdiovqu) using the public publishable anon key.
// Master editorial tables (blog_*) remain locked behind staff RLS.
const IS_STAGING_MODE = import.meta.env.VITE_STAGING_MODE === "true";
const PUBLIC_BLOG_URL = IS_STAGING_MODE
  ? (import.meta.env.VITE_CRM_SUPABASE_URL || "")
  : (import.meta.env.VITE_CRM_SUPABASE_URL || "https://lpbdwmpglwdedqdiovqu.supabase.co");
const PUBLIC_BLOG_KEY = IS_STAGING_MODE
  ? (import.meta.env.VITE_CRM_SUPABASE_ANON_KEY || "")
  : (import.meta.env.VITE_CRM_SUPABASE_ANON_KEY || "sb_publishable_utQg3elK6ABDBg2mREJRQg_cL3782kP");

const publicBlogSupabase = createClient(PUBLIC_BLOG_URL, PUBLIC_BLOG_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const publicDb = publicBlogSupabase as any;
const crmDb = crmSupabase as any;

// ==============================================================================
// PUBLIC READ API (Published-only mirror tables: public_blog_*)
// ==============================================================================

export async function fetchPublishedBlogArticles(): Promise<BlogArticle[]> {
  const { data, error } = await publicDb
    .from("public_blog_articles")
    .select(`
      *,
      category:public_blog_categories(*)
    `)
    .eq("publish_status", "published")
    .order("published_at", { ascending: false })
    .limit(200);

  if (error) throw error;
  return (data ?? []) as BlogArticle[];
}

export async function fetchPublishedBlogCategories(): Promise<BlogCategory[]> {
  const { data, error } = await publicDb
    .from("public_blog_categories")
    .select("*")
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) throw error;
  return (data ?? []) as BlogCategory[];
}

export async function fetchPublishedBlogArticleBySlug(
  slug: string
): Promise<BlogArticle | null> {
  const { data, error } = await publicDb
    .from("public_blog_articles")
    .select(`
      *,
      category:public_blog_categories(*)
    `)
    .eq("slug", slug)
    .eq("publish_status", "published")
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  // Fetch associated tags
  const { data: tagRows } = await publicDb
    .from("public_blog_article_tags")
    .select("tag:public_blog_tags(*)")
    .eq("article_id", data.id);

  const tags: BlogTag[] = (tagRows ?? [])
    .map((r: { tag: BlogTag | null }) => r.tag)
    .filter(Boolean);

  return {
    ...(data as BlogArticle),
    tags,
  };
}

export async function fetchRelatedPublishedArticles(
  article: BlogArticle,
  limit = 3
): Promise<BlogArticle[]> {
  if (article.related_article_ids && article.related_article_ids.length > 0) {
    const { data } = await publicDb
      .from("public_blog_articles")
      .select("*, category:public_blog_categories(*)")
      .in("id", article.related_article_ids)
      .eq("publish_status", "published")
      .limit(limit);

    if (data && data.length > 0) {
      return data as BlogArticle[];
    }
  }

  let query = publicDb
    .from("public_blog_articles")
    .select("*, category:public_blog_categories(*)")
    .eq("publish_status", "published")
    .neq("id", article.id)
    .order("published_at", { ascending: false })
    .limit(limit);

  if (article.category_id) {
    query = query.eq("category_id", article.category_id);
  }

  const { data } = await query;
  if (data && data.length > 0) return data as BlogArticle[];

  // Fallback to latest articles if category has no siblings
  const { data: fallback } = await publicDb
    .from("public_blog_articles")
    .select("*, category:public_blog_categories(*)")
    .eq("publish_status", "published")
    .neq("id", article.id)
    .order("published_at", { ascending: false })
    .limit(limit);

  return (fallback ?? []) as BlogArticle[];
}

// ==============================================================================
// CRM EDITORIAL API (LPBD: lpbdwmpglwdedqdiovqu)
// ==============================================================================

export async function crmFetchBlogArticles(): Promise<BlogArticle[]> {
  const { data, error } = await crmDb
    .from("blog_articles")
    .select(`
      *,
      category:blog_categories(*)
    `)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as BlogArticle[];
}

export async function crmFetchBlogCategories(): Promise<BlogCategory[]> {
  const { data, error } = await crmDb
    .from("blog_categories")
    .select("*")
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) throw error;
  return (data ?? []) as BlogCategory[];
}

export async function crmFetchBlogTags(): Promise<BlogTag[]> {
  const { data, error } = await crmDb
    .from("blog_tags")
    .select("*")
    .order("name", { ascending: true });

  if (error) throw error;
  return (data ?? []) as BlogTag[];
}

export async function crmFetchBlogArticleById(id: string): Promise<{
  article: BlogArticle | null;
  images: BlogArticleImage[];
  history: BlogPublicationHistoryEntry[];
  tagIds: string[];
}> {
  const { data: article, error } = await crmDb
    .from("blog_articles")
    .select(`
      *,
      category:blog_categories(*)
    `)
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  if (!article) {
    return { article: null, images: [], history: [], tagIds: [] };
  }

  const [imagesRes, historyRes, tagsRes] = await Promise.all([
    crmDb
      .from("blog_article_images")
      .select("*")
      .eq("article_id", id)
      .order("sort_order", { ascending: true }),
    crmDb
      .from("blog_publication_history")
      .select("*")
      .eq("article_id", id)
      .order("created_at", { ascending: false }),
    crmDb.from("blog_article_tags").select("tag_id").eq("article_id", id),
  ]);

  return {
    article: article as BlogArticle,
    images: (imagesRes.data ?? []) as BlogArticleImage[],
    history: (historyRes.data ?? []) as BlogPublicationHistoryEntry[],
    tagIds: (tagsRes.data ?? []).map((t: { tag_id: string }) => t.tag_id),
  };
}

export async function crmUploadBlogImage(
  articleId: string,
  file: File,
  role: "hero" | "og" | "inline" | "diagram",
  altText: string,
  caption?: string
): Promise<BlogArticleImage> {
  if (!altText.trim()) {
    throw new Error("Alt text is required for every blog image.");
  }

  const safeFileName = `${Date.now()}-${file.name
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")}`;
  const storagePath = `articles/${articleId}/${role}/${safeFileName}`;

  const { error: uploadErr } = await crmSupabase.storage
    .from("blog-media")
    .upload(storagePath, file, {
      cacheControl: "31536000",
      contentType: file.type || "image/webp",
      upsert: false,
    });

  if (uploadErr) {
    throw new Error(`Image upload failed: ${uploadErr.message}`);
  }

  const { data: urlData } = crmSupabase.storage
    .from("blog-media")
    .getPublicUrl(storagePath);

  const publicUrl = urlData.publicUrl;

  const { data: record, error: dbErr } = await crmDb
    .from("blog_article_images")
    .insert({
      article_id: articleId,
      storage_bucket: "blog-media",
      storage_path: storagePath,
      public_url: publicUrl,
      role,
      alt_text: altText.trim(),
      caption: caption?.trim() || null,
    })
    .select("*")
    .single();

  if (dbErr) {
    throw new Error(`Failed to register image metadata: ${dbErr.message}`);
  }

  return record as BlogArticleImage;
}

export async function crmInvokePublishBlogArticle(payload: {
  articleId: string;
  action: "publish" | "unpublish" | "validate_only";
  reason: string;
}) {
  const { data, error } = await crmSupabase.functions.invoke(
    "publish-blog-article",
    { body: payload }
  );

  if (error) {
    throw new Error(error.message || "Edge Function invocation failed");
  }
  if (data?.error) {
    const details = Array.isArray(data.details)
      ? ` (${data.details.join(" ")})`
      : "";
    throw new Error(`${data.error}${details}`);
  }
  return data;
}
