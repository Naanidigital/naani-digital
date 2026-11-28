import { createClient } from "@supabase/supabase-js";

const SITE = "https://www.naani.in";
const IS_STAGING_MODE =
  process.env.STAGING_MODE === "true" || process.env.VITE_STAGING_MODE === "true";
const SUPABASE_URL = IS_STAGING_MODE
  ? (
      process.env.VITE_SUPABASE_URL ||
      process.env.SUPABASE_URL ||
      process.env.VITE_CRM_SUPABASE_URL ||
      ""
    )
  : (
      process.env.VITE_CRM_SUPABASE_URL ||
      process.env.CRM_SUPABASE_URL ||
      "https://lpbdwmpglwdedqdiovqu.supabase.co"
    );
const SUPABASE_ANON_KEY = IS_STAGING_MODE
  ? (
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.VITE_CRM_SUPABASE_ANON_KEY ||
      ""
    )
  : (
      process.env.VITE_CRM_SUPABASE_ANON_KEY ||
      process.env.CRM_SUPABASE_ANON_KEY ||
      "sb_publishable_utQg3elK6ABDBg2mREJRQg_cL3782kP"
    );
const BLOG_ARTICLES_TABLE =
  process.env.BLOG_PUBLIC_TABLES_TARGET === "external_hadx" || IS_STAGING_MODE
    ? "blog_articles"
    : "public_blog_articles";

function assertSafeStagingEnv() {
  if (!IS_STAGING_MODE) return;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error("[Staging Safety Guard] Missing staging SUPABASE_URL or ANON_KEY.");
  }
  if (
    SUPABASE_URL.includes("hadxpgwzmvxqslcyykyw") ||
    SUPABASE_URL.includes("lpbdwmpglwdedqdiovqu")
  ) {
    throw new Error("[Staging Safety Guard] Refusing production Supabase reference in staging mode.");
  }
}

const escapeXml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const urlEntry = (
  loc: string,
  { lastmod, changefreq = "weekly", priority = "0.8" }: { lastmod?: string; changefreq?: string; priority?: string } = {}
) =>
  [
    "  <url>",
    `    <loc>${escapeXml(loc)}</loc>`,
    lastmod ? `    <lastmod>${escapeXml(lastmod)}</lastmod>` : null,
    `    <changefreq>${changefreq}</changefreq>`,
    `    <priority>${priority}</priority>`,
    "  </url>",
  ]
    .filter(Boolean)
    .join("\n");

export default async function handler(_req: any, res: any) {
  assertSafeStagingEnv();
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let articles: Array<{ slug: string; published_at: string | null; content_updated_at: string | null }> = [];
  try {
    const { data, error } = await supabase
      .from(BLOG_ARTICLES_TABLE)
      .select("slug, published_at, content_updated_at")
      .eq("publish_status", "published")
      .eq("noindex", false)
      .order("published_at", { ascending: false })
      .limit(2000);

    if (!error && Array.isArray(data)) {
      articles = data;
    }
  } catch {
    // Graceful empty blog sitemap fallback
  }

  const latestDate = articles[0]
    ? (articles[0].content_updated_at || articles[0].published_at || "").slice(0, 10)
    : undefined;

  const entries = [
    urlEntry(`${SITE}/blog`, {
      lastmod: latestDate || undefined,
      changefreq: "daily",
      priority: "0.85",
    }),
    ...articles
      .filter((a) => Boolean(a.slug))
      .map((a) =>
        urlEntry(`${SITE}/blog/${a.slug}`, {
          lastmod: (a.content_updated_at || a.published_at || "").slice(0, 10) || undefined,
          changefreq: "weekly",
          priority: "0.8",
        })
      ),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return res.status(200).send(xml);
}
