// ==============================================================================
// Supabase Edge Function: publish-blog-article
// Target Backend: lpbdwmpglwdedqdiovqu (Master Editorial & CRM Database)
// Public Sync Target: hadxpgwzmvxqslcyykyw (Public Website Database)
//
// Responsibilities:
// 1. Authenticate caller JWT and verify 'admin' role in LPBD public.user_roles.
// 2. Enforce explicit admin approval before publishing (never publish drafts).
// 3. Validate SEO metadata, slug, featured image & alt text.
// 4. Sync category, tags, article, article_tags, and article_images to HADX
//    with full error checking and publication_failed rollback reporting.
// 5. Verify HADX write before updating LPBD publish_status = 'published'.
// 6. Write immutable entry to public.blog_publication_history.
//
// Note: Does NOT trigger full-site Vercel rebuilds. Public blog routes read
// published articles from HADX, and /sitemaps/blog.xml + /api/blog-og serve
// dynamic sitemap and crawler metadata directly from HADX.
// ==============================================================================

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.48.0";

const LPBD_URL = Deno.env.get("SUPABASE_URL") || "https://lpbdwmpglwdedqdiovqu.supabase.co";
const LPBD_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

const BLOG_PUBLIC_TABLES_TARGET = Deno.env.get("BLOG_PUBLIC_TABLES_TARGET") || "external_hadx";
const USE_LPBD_PUBLIC_MIRROR = BLOG_PUBLIC_TABLES_TARGET === "lpbd_public_tables";
const TARGET_PREFIX = USE_LPBD_PUBLIC_MIRROR ? "public_blog_" : "blog_";
const T_CATEGORIES = `${TARGET_PREFIX}categories`;
const T_TAGS = `${TARGET_PREFIX}tags`;
const T_ARTICLES = `${TARGET_PREFIX}articles`;
const T_ARTICLE_TAGS = `${TARGET_PREFIX}article_tags`;
const T_ARTICLE_IMAGES = `${TARGET_PREFIX}article_images`;

const IS_STAGING_LPBD = LPBD_URL.includes("bhwoenqfxbgkbrsmahjt");
const HADX_URL =
  Deno.env.get("HADX_SUPABASE_URL") ||
  (IS_STAGING_LPBD ? "" : "https://hadxpgwzmvxqslcyykyw.supabase.co");
const HADX_SERVICE_ROLE_KEY = Deno.env.get("HADX_SERVICE_ROLE_KEY") || "";

function getHadxConfigError(): string | null {
  if (USE_LPBD_PUBLIC_MIRROR) {
    if (IS_STAGING_LPBD) {
      return "Staging Safety Guard: lpbd_public_tables mirror mode is disabled on staging LPBD.";
    }
    if (!LPBD_SERVICE_ROLE_KEY) {
      return "Server Configuration Error: Missing SUPABASE_SERVICE_ROLE_KEY.";
    }
    return null;
  }
  if (!HADX_URL) {
    return IS_STAGING_LPBD
      ? "Staging Safety Guard: Missing HADX_SUPABASE_URL on staging LPBD."
      : "Server Configuration Error: Missing HADX_SUPABASE_URL.";
  }
  if (
    IS_STAGING_LPBD &&
    (HADX_URL.includes("hadxpgwzmvxqslcyykyw") || HADX_URL.includes("lpbdwmpglwdedqdiovqu"))
  ) {
    return "Staging Safety Guard: Refusing production Supabase reference on staging LPBD.";
  }
  if (!HADX_SERVICE_ROLE_KEY) {
    return "Server Configuration Error: Missing HADX_SERVICE_ROLE_KEY.";
  }
  return null;
}

function createPublicTargetAdmin() {
  if (USE_LPBD_PUBLIC_MIRROR) {
    return lpbdAdmin;
  }
  return createClient(HADX_URL, HADX_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface PublishBlogPayload {
  articleId?: string;
  articleSlug?: string;
  action: "publish" | "unpublish" | "validate_only";
  reason: string;
}

const lpbdAdmin = createClient(LPBD_URL, LPBD_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  try {
    // 1. Authenticate caller and verify 'admin' role
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "Missing Authorization header." }, 401);
    }

    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    const { data: userData, error: userErr } = await lpbdAdmin.auth.getUser(token);
    if (userErr || !userData.user) {
      return jsonResponse({ error: "Invalid or expired session token." }, 401);
    }

    const caller = userData.user;
    const { data: roleRow, error: roleErr } = await lpbdAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.id)
      .maybeSingle();

    if (roleErr || !roleRow || roleRow.role !== "admin") {
      return jsonResponse(
        { error: "Forbidden: Only authorized administrators may publish or unpublish blog articles." },
        403
      );
    }

    // 2. Parse and validate request payload
    let body: PublishBlogPayload;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON request body." }, 400);
    }

    const { articleId, articleSlug, action, reason } = body;

    if (!["publish", "unpublish", "validate_only"].includes(action)) {
      return jsonResponse(
        { error: "Invalid action. Expected 'publish', 'unpublish', or 'validate_only'." },
        400
      );
    }

    if (!articleId && !articleSlug) {
      return jsonResponse({ error: "Either articleId or articleSlug is required." }, 400);
    }

    if (action !== "validate_only" && (!reason || reason.trim().length < 5)) {
      return jsonResponse(
        { error: "A valid editorial reason (minimum 5 characters) is required for the audit log." },
        400
      );
    }

    // 3. Load article from LPBD
    let query = lpbdAdmin.from("blog_articles").select("*");
    if (articleId) query = query.eq("id", articleId);
    else if (articleSlug) query = query.eq("slug", articleSlug);

    const { data: article, error: fetchErr } = await query.maybeSingle();
    if (fetchErr || !article) {
      return jsonResponse(
        { error: `Blog article not found in LPBD: ${fetchErr?.message || "Not found"}` },
        404
      );
    }

    // 4. Unpublish flow
    if (action === "unpublish") {
      const fromStatus = article.publish_status;
      const nowIso = new Date().toISOString();

      const hadxConfigErr = getHadxConfigError();
      if (hadxConfigErr) {
        const abortMsg = `Unpublish aborted: ${hadxConfigErr}`;
        await lpbdAdmin
          .from("blog_articles")
          .update({
            synchronization_status: "failed",
            last_synchronization_error: abortMsg,
            updated_at: nowIso,
          })
          .eq("id", article.id);

        await writeHistory({
          articleId: article.id,
          articleSlug: article.slug,
          action: "unpublish",
          fromStatus,
          toStatus: fromStatus,
          performerId: caller.id,
          performerEmail: caller.email || "admin",
          reason: `${reason} [FAILED: ${abortMsg}]`,
        });

        return jsonResponse({ error: hadxConfigErr }, 500);
      }

      const hadxAdmin = createPublicTargetAdmin();

      const { error: hadxDelErr } = await hadxAdmin
        .from(T_ARTICLES)
        .delete()
        .eq("id", article.id);

      if (hadxDelErr) {
        const errMsg = `Unpublish HADX delete failed: ${hadxDelErr.message}`;
        await lpbdAdmin
          .from("blog_articles")
          .update({
            synchronization_status: "failed",
            last_synchronization_error: errMsg,
            updated_at: nowIso,
          })
          .eq("id", article.id);

        await writeHistory({
          articleId: article.id,
          articleSlug: article.slug,
          action: "unpublish",
          fromStatus,
          toStatus: fromStatus,
          performerId: caller.id,
          performerEmail: caller.email || "admin",
          reason: `${reason} [FAILED: ${errMsg}]`,
        });

        return jsonResponse(
          { error: `Failed to remove article from HADX: ${hadxDelErr.message}` },
          502
        );
      }

      // Verify HADX deletion before updating LPBD status
      const { data: leftoverRow, error: verifyDelErr } = await hadxAdmin
        .from(T_ARTICLES)
        .select("id")
        .eq("id", article.id)
        .maybeSingle();

      if (verifyDelErr || leftoverRow) {
        const verifyMsg = verifyDelErr
          ? `Unpublish HADX post-delete verification failed: ${verifyDelErr.message}`
          : "Unpublish verification failed: article still present in HADX.";
        await lpbdAdmin
          .from("blog_articles")
          .update({
            synchronization_status: "failed",
            last_synchronization_error: verifyMsg,
            updated_at: nowIso,
          })
          .eq("id", article.id);

        await writeHistory({
          articleId: article.id,
          articleSlug: article.slug,
          action: "unpublish",
          fromStatus,
          toStatus: fromStatus,
          performerId: caller.id,
          performerEmail: caller.email || "admin",
          reason: `${reason} [FAILED: ${verifyMsg}]`,
        });

        return jsonResponse({ error: verifyMsg }, 502);
      }

      const { error: unpubErr } = await lpbdAdmin
        .from("blog_articles")
        .update({
          publish_status: "unpublished",
          synchronization_status: "pending",
          last_synchronization_error: null,
          public_database_record_id: null,
          updated_at: nowIso,
        })
        .eq("id", article.id);

      if (unpubErr) {
        const partialMsg = `HADX record deleted, but LPBD status update failed: ${unpubErr.message}. Retry unpublish to recover LPBD state.`;
        await lpbdAdmin
          .from("blog_articles")
          .update({
            synchronization_status: "failed",
            last_synchronization_error: partialMsg,
            public_database_record_id: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", article.id);

        await writeHistory({
          articleId: article.id,
          articleSlug: article.slug,
          action: "unpublish",
          fromStatus,
          toStatus: fromStatus,
          performerId: caller.id,
          performerEmail: caller.email || "admin",
          reason: `${reason} [PARTIAL FAILURE: ${partialMsg}]`,
        });

        return jsonResponse({ error: partialMsg }, 502);
      }

      await writeHistory({
        articleId: article.id,
        articleSlug: article.slug,
        action: "unpublish",
        fromStatus,
        toStatus: "unpublished",
        performerId: caller.id,
        performerEmail: caller.email || "admin",
        reason,
      });

      return jsonResponse({
        success: true,
        message: `Article "${article.title}" unpublished from public site.`,
      });
    }

    // 5. Server-side validation & explicit approval guard
    const validationErrors: string[] = [];
    if (!article.title?.trim()) validationErrors.push("Article title is required.");
    if (!article.slug?.trim()) validationErrors.push("Article slug is required.");
    if (!article.content_body?.trim() || article.content_body.trim().length < 150) {
      validationErrors.push("Article body must be at least 150 characters.");
    }
    if (!article.seo_title?.trim()) validationErrors.push("SEO title is required.");
    if (!article.meta_description?.trim()) validationErrors.push("Meta description is required.");
    if (!article.featured_image_url?.trim()) validationErrors.push("Featured image URL is required.");
    if (!article.featured_image_alt?.trim()) validationErrors.push("Featured image alt text is required.");

    const isExplicitlyApproved =
      article.approval_status === "approved" &&
      Boolean(article.approved_by) &&
      Boolean(article.approved_at);

    if (!isExplicitlyApproved) {
      validationErrors.push(
        `Explicit administrator approval is required before publishing (current approval_status: '${article.approval_status}').`
      );
    }

    if (action === "validate_only") {
      return jsonResponse({
        valid: validationErrors.length === 0,
        errors: validationErrors,
        article: {
          id: article.id,
          slug: article.slug,
          title: article.title,
          publish_status: article.publish_status,
          approval_status: article.approval_status,
        },
      });
    }

    if (validationErrors.length > 0) {
      return jsonResponse(
        {
          error: "Article validation failed. Resolve all errors and approve before publishing.",
          details: validationErrors,
        },
        422
      );
    }

    // 6. Sync to HADX Public Read DB
    const hadxConfigErr = getHadxConfigError();
    if (hadxConfigErr) {
      await recordPublishFailure(
        article,
        caller.id,
        caller.email || "admin",
        hadxConfigErr
      );
      return jsonResponse({ error: hadxConfigErr }, 500);
    }

    const hadxAdmin = createPublicTargetAdmin();

    let hadxExistedBefore = false;
    let hadxArticleUpsertedThisRun = false;

    try {
      // 6a. Sync category if present
      if (article.category_id) {
        const { data: cat, error: catFetchErr } = await lpbdAdmin
          .from("blog_categories")
          .select("id, slug, name, description, seo_title, meta_description, display_order, created_at, updated_at")
          .eq("id", article.category_id)
          .maybeSingle();

        if (catFetchErr) throw new Error(`Category fetch failed: ${catFetchErr.message}`);
        if (cat) {
          const { error: catErr } = await hadxAdmin
            .from(T_CATEGORIES)
            .upsert(cat, { onConflict: "id" });
          if (catErr) throw new Error(`Category sync failed: ${catErr.message}`);
        }
      }

      // 6b. Fetch & sync tags
      const { data: tagJoinRows, error: tagJoinErr } = await lpbdAdmin
        .from("blog_article_tags")
        .select("tag_id")
        .eq("article_id", article.id);

      if (tagJoinErr) throw new Error(`Article tags fetch failed: ${tagJoinErr.message}`);

      const tagIds = (tagJoinRows || []).map((r: { tag_id: string }) => r.tag_id);
      if (tagIds.length > 0) {
        const { data: tagRows, error: tagsFetchErr } = await lpbdAdmin
          .from("blog_tags")
          .select("id, slug, name, created_at")
          .in("id", tagIds);

        if (tagsFetchErr) throw new Error(`Tags fetch failed: ${tagsFetchErr.message}`);
        if (tagRows && tagRows.length > 0) {
          const { error: tagErr } = await hadxAdmin
            .from(T_TAGS)
            .upsert(tagRows, { onConflict: "id" });
          if (tagErr) throw new Error(`Tag sync failed: ${tagErr.message}`);
        }
      }

      // 6c. Guard against slug collision with different UUID and detect prior live HADX row
      const [{ data: slugOwner, error: slugCheckErr }, { data: existingHadxRow, error: existingHadxErr }] =
        await Promise.all([
          hadxAdmin.from(T_ARTICLES).select("id").eq("slug", article.slug).maybeSingle(),
          hadxAdmin.from(T_ARTICLES).select("id, published_at").eq("id", article.id).maybeSingle(),
        ]);

      if (slugCheckErr) {
        throw new Error(`HADX slug collision check failed: ${slugCheckErr.message}`);
      }
      if (existingHadxErr) {
        throw new Error(`HADX existing article lookup failed: ${existingHadxErr.message}`);
      }

      if (slugOwner && slugOwner.id !== article.id) {
        throw new Error(
          `Slug "${article.slug}" already exists in HADX under a different article ID (${slugOwner.id}).`
        );
      }

      hadxExistedBefore = Boolean(existingHadxRow?.id);

      // 6d. Sync article record (preserving original published_at on retry or re-publish)
      const nowIso = new Date().toISOString();
      const firstPublishedAt = article.published_at || existingHadxRow?.published_at || nowIso;
      const contentUpdatedAt =
        article.published_at || existingHadxRow?.published_at ? nowIso : firstPublishedAt;

      const hadxArticlePayload = {
        id: article.id,
        slug: article.slug,
        title: article.title,
        subtitle: article.subtitle,
        excerpt: article.excerpt,
        category_id: article.category_id,
        author_name: article.author_name || "Naani Projects Editorial",
        author_role: article.author_role || "Hyderabad Real Estate Advisory",
        content_format: article.content_format || "markdown",
        content_body: article.content_body,
        content_blocks: article.content_blocks || [],
        toc_items: article.toc_items || [],
        faqs: article.faqs || [],
        featured_image_url: article.featured_image_url,
        featured_image_alt: article.featured_image_alt,
        reading_time_minutes: article.reading_time_minutes || 5,
        seo_title: article.seo_title,
        meta_description: article.meta_description,
        canonical_url: article.canonical_url || `https://www.naani.in/blog/${article.slug}`,
        og_image_url: article.og_image_url || article.featured_image_url,
        focus_keyword: article.focus_keyword,
        secondary_keywords: article.secondary_keywords || [],
        noindex: Boolean(article.noindex),
        schema_override: article.schema_override || {},
        related_project_slugs: article.related_project_slugs || [],
        related_location_slugs: article.related_location_slugs || [],
        related_article_ids: article.related_article_ids || [],
        publish_status: "published",
        published_at: firstPublishedAt,
        content_updated_at: contentUpdatedAt,
        updated_at: nowIso,
      };

      const { error: articleSyncErr } = await hadxAdmin
        .from(T_ARTICLES)
        .upsert(hadxArticlePayload, { onConflict: "id" });

      if (articleSyncErr) {
        throw new Error(`Article upsert failed: ${articleSyncErr.message}`);
      }
      hadxArticleUpsertedThisRun = true;

      // 6e. Sync article_tags safely (upsert first, then prune removed tags)
      if (tagIds.length > 0) {
        const { error: upsertTagsErr } = await hadxAdmin
          .from(T_ARTICLE_TAGS)
          .upsert(
            tagIds.map((tag_id: string) => ({ article_id: article.id, tag_id })),
            { onConflict: "article_id,tag_id", ignoreDuplicates: true }
          );
        if (upsertTagsErr) throw new Error(`HADX tag upsert failed: ${upsertTagsErr.message}`);

        const { data: existingTagLinks, error: existingTagsErr } = await hadxAdmin
          .from(T_ARTICLE_TAGS)
          .select("tag_id")
          .eq("article_id", article.id);
        if (existingTagsErr) throw new Error(`HADX tag read failed: ${existingTagsErr.message}`);

        const staleTagIds = (existingTagLinks || [])
          .map((r: { tag_id: string }) => r.tag_id)
          .filter((tid: string) => !tagIds.includes(tid));

        if (staleTagIds.length > 0) {
          const { error: delTagsErr } = await hadxAdmin
            .from(T_ARTICLE_TAGS)
            .delete()
            .eq("article_id", article.id)
            .in("tag_id", staleTagIds);
          if (delTagsErr) throw new Error(`HADX tag cleanup failed: ${delTagsErr.message}`);
        }
      } else {
        const { error: delTagsErr } = await hadxAdmin
          .from(T_ARTICLE_TAGS)
          .delete()
          .eq("article_id", article.id);
        if (delTagsErr) throw new Error(`HADX tag cleanup failed: ${delTagsErr.message}`);
      }

      // 6f. Sync article_images safely (upsert first, then prune removed images)
      const { data: imageRows, error: imgFetchErr } = await lpbdAdmin
        .from("blog_article_images")
        .select("id, article_id, storage_bucket, storage_path, public_url, role, alt_text, caption, width, height, sort_order, created_at")
        .eq("article_id", article.id);
      if (imgFetchErr) throw new Error(`Image fetch failed: ${imgFetchErr.message}`);

      const nextImgIds = (imageRows || []).map((r: { id: string }) => r.id);
      if (imageRows && imageRows.length > 0) {
        const { error: upsertImgsErr } = await hadxAdmin
          .from(T_ARTICLE_IMAGES)
          .upsert(imageRows, { onConflict: "id" });
        if (upsertImgsErr) throw new Error(`HADX image upsert failed: ${upsertImgsErr.message}`);

        const { data: existingImgLinks, error: existingImgsErr } = await hadxAdmin
          .from(T_ARTICLE_IMAGES)
          .select("id")
          .eq("article_id", article.id);
        if (existingImgsErr) throw new Error(`HADX image read failed: ${existingImgsErr.message}`);

        const staleImgIds = (existingImgLinks || [])
          .map((r: { id: string }) => r.id)
          .filter((iid: string) => !nextImgIds.includes(iid));

        if (staleImgIds.length > 0) {
          const { error: delImgsErr } = await hadxAdmin
            .from(T_ARTICLE_IMAGES)
            .delete()
            .eq("article_id", article.id)
            .in("id", staleImgIds);
          if (delImgsErr) throw new Error(`HADX image cleanup failed: ${delImgsErr.message}`);
        }
      } else {
        const { error: delImgsErr } = await hadxAdmin
          .from(T_ARTICLE_IMAGES)
          .delete()
          .eq("article_id", article.id);
        if (delImgsErr) throw new Error(`HADX image cleanup failed: ${delImgsErr.message}`);
      }

      // 7. Verify HADX row (ID, slug, publish_status) before marking LPBD published
      const { data: verifiedRow, error: verifyErr } = await hadxAdmin
        .from(T_ARTICLES)
        .select("id, slug, publish_status")
        .eq("id", article.id)
        .maybeSingle();

      if (
        verifyErr ||
        !verifiedRow ||
        verifiedRow.slug !== article.slug ||
        verifiedRow.publish_status !== "published"
      ) {
        throw new Error(
          verifyErr
            ? `HADX post-write verification failed: ${verifyErr.message}`
            : "HADX post-write verification failed: missing or mismatched published record."
        );
      }

      const fromStatus = article.publish_status;
      const { error: lpbdUpdErr } = await lpbdAdmin
        .from("blog_articles")
        .update({
          publish_status: "published",
          published_at: firstPublishedAt,
          content_updated_at: contentUpdatedAt,
          synchronization_status: "synced",
          last_synchronized_at: nowIso,
          last_synchronization_error: null,
          public_database_record_id: verifiedRow.id,
          updated_at: nowIso,
        })
        .eq("id", article.id);

      if (lpbdUpdErr) throw new Error(`LPBD status update failed: ${lpbdUpdErr.message}`);

      await writeHistory({
        articleId: article.id,
        articleSlug: article.slug,
        action: fromStatus === "published" ? "update_published" : "publish_sync",
        fromStatus,
        toStatus: "published",
        performerId: caller.id,
        performerEmail: caller.email || "admin",
        reason,
        snapshot: {
          title: article.title,
          seo_title: article.seo_title,
          meta_description: article.meta_description,
          published_at: firstPublishedAt,
          content_updated_at: contentUpdatedAt,
        },
      });

      return jsonResponse({
        success: true,
        message: `Article "${article.title}" published to Naani.in.`,
        slug: article.slug,
        publishedAt: firstPublishedAt,
        updatedAt: contentUpdatedAt,
      });
    } catch (syncErr: unknown) {
      let msg = syncErr instanceof Error ? syncErr.message : "Unknown HADX synchronization error";

      // Compensating cleanup for first-time publish partial failures: remove newly inserted HADX row
      // so LPBD never reports publication_failed while an incomplete article remains live on HADX.
      if (!hadxExistedBefore && hadxArticleUpsertedThisRun) {
        const { error: rollbackErr } = await hadxAdmin
          .from(T_ARTICLES)
          .delete()
          .eq("id", article.id);
        msg += rollbackErr
          ? ` (Compensating HADX rollback failed: ${rollbackErr.message})`
          : " (Compensating HADX rollback removed incomplete public record.)";
      } else if (hadxExistedBefore) {
        msg += " (Existing HADX record preserved; retry publish to re-synchronize.)";
      }

      await recordPublishFailure(article, caller.id, caller.email || "admin", msg);
      return jsonResponse({ error: `HADX synchronization failed: ${msg}` }, 502);
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return jsonResponse({ error: message }, 500);
  }
});

async function recordPublishFailure(
  article: { id: string; slug: string; publish_status: string },
  performerId: string,
  performerEmail: string,
  errorMessage: string
) {
  const { error: failUpdErr } = await lpbdAdmin
    .from("blog_articles")
    .update({
      publish_status: "publication_failed",
      synchronization_status: "failed",
      last_synchronization_error: errorMessage,
      updated_at: new Date().toISOString(),
    })
    .eq("id", article.id);

  if (failUpdErr) {
    console.error("[publish-blog-article] Failed to record failure state in LPBD:", failUpdErr.message);
  }

  await writeHistory({
    articleId: article.id,
    articleSlug: article.slug,
    action: "publish_sync",
    fromStatus: article.publish_status,
    toStatus: "publication_failed",
    performerId,
    performerEmail,
    reason: `Synchronization to HADX failed: ${errorMessage}`,
  });
}

async function writeHistory(entry: {
  articleId: string;
  articleSlug: string;
  action: string;
  fromStatus: string;
  toStatus: string;
  performerId: string | null;
  performerEmail: string;
  reason: string;
  snapshot?: Record<string, unknown>;
}) {
  try {
    await lpbdAdmin.from("blog_publication_history").insert({
      article_id: entry.articleId,
      article_slug: entry.articleSlug,
      action: entry.action,
      from_status: entry.fromStatus,
      to_status: entry.toStatus,
      performed_by: entry.performerId,
      performer_email: entry.performerEmail,
      reason: entry.reason,
      content_snapshot: entry.snapshot || {},
    });
  } catch (e) {
    console.warn("[publish-blog-article] Failed to write history:", e);
  }
}
