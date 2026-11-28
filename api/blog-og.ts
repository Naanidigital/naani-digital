import { createClient } from "@supabase/supabase-js";

const SITE = "https://www.naani.in";
const DEFAULT_OG = `${SITE}/naani-projects-logo.png`;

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
const USE_EXTERNAL_HADX_TABLES =
  process.env.BLOG_PUBLIC_TABLES_TARGET === "external_hadx" || IS_STAGING_MODE;
const BLOG_ARTICLES_TABLE = USE_EXTERNAL_HADX_TABLES ? "blog_articles" : "public_blog_articles";
const BLOG_CATEGORIES_TABLE = USE_EXTERNAL_HADX_TABLES ? "blog_categories" : "public_blog_categories";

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

const escapeHtml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

function renderMarkdownToStaticHtml(md: string): string {
  const lines = (md || "").replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || /^([-*_])\1{2,}$/.test(line) || /^\|(?:\s*:?-{3,}:?\s*\|)+\s*$/.test(line)) {
      continue;
    }
    const hm = line.match(/^(#{1,4})\s+(.+)$/);
    if (hm) {
      const lvl = hm[1].length <= 2 ? 2 : hm[1].length === 3 ? 3 : 4;
      out.push(`<h${lvl}>${escapeHtml(hm[2])}</h${lvl}>`);
      continue;
    }
    const im = line.match(/^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)$/);
    if (im) {
      out.push(`<figure><img src="${escapeHtml(im[2])}" alt="${escapeHtml(im[1])}" style="max-width:100%;height:auto;" />${im[3] ? `<figcaption>${escapeHtml(im[3])}</figcaption>` : ""}</figure>`);
      continue;
    }
    const clean = line
      .replace(/^[-*+]\s+/, "• ")
      .replace(/^>\s?/, "")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+|\/[^)]+)\)/g, "$1 ($2)")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/\*([^*]+)\*/g, "$1");
    out.push(`<p>${escapeHtml(clean)}</p>`);
  }
  return out.join("\n");
}

export default async function handler(req: any, res: any) {
  assertSafeStagingEnv();
  const rawSlug = typeof req.query?.slug === "string" ? req.query.slug : "";
  const slug = rawSlug.trim().toLowerCase();

  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res
      .status(404)
      .send("<!doctype html><html><head><meta name=\"robots\" content=\"noindex,nofollow\" /><title>Not Found | Naani Projects</title></head><body><h1>Article Not Found</h1></body></html>");
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: article, error } = await supabase
    .from(BLOG_ARTICLES_TABLE)
    .select(`
      id, slug, title, subtitle, excerpt, author_name, content_body, faqs,
      featured_image_url, featured_image_alt, seo_title, meta_description,
      canonical_url, og_image_url, noindex, published_at, content_updated_at,
      category:${BLOG_CATEGORIES_TABLE}(name, slug)
    `)
    .eq("slug", slug)
    .eq("publish_status", "published")
    .maybeSingle();

  if (error || !article) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    return res
      .status(404)
      .send("<!doctype html><html><head><meta name=\"robots\" content=\"noindex,nofollow\" /><title>Article Not Found | Naani Projects</title></head><body><h1>Article Not Found</h1></body></html>");
  }

  const canonical = article.canonical_url || `${SITE}/blog/${article.slug}`;
  const title = article.seo_title || `${article.title} | Naani Projects`;
  const description =
    article.meta_description ||
    article.excerpt ||
    `Read ${article.title} on Naani Projects — Hyderabad Real Estate Insights.`;
  const ogImage = article.og_image_url || article.featured_image_url || DEFAULT_OG;
  const publishedIso = article.published_at || new Date().toISOString();
  const modifiedIso = article.content_updated_at || publishedIso;
  const category = Array.isArray(article.category) ? article.category[0] : article.category;
  const categoryName = category?.name;
  const categorySlug = category?.slug;
  const robots = article.noindex ? "noindex,nofollow" : "index,follow";

  const faqs = (Array.isArray(article.faqs) ? article.faqs : []).filter(
    (f: any) => Boolean((f?.q || f?.question || "").trim() && (f?.a || f?.answer || "").trim())
  );

  const graph: any[] = [
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE}/blog` },
        ...(categoryName
          ? [
              {
                "@type": "ListItem",
                position: 3,
                name: categoryName,
                item: categorySlug
                  ? `${SITE}/blog?category=${encodeURIComponent(categorySlug)}`
                  : `${SITE}/blog`,
              },
              { "@type": "ListItem", position: 4, name: article.title, item: canonical },
            ]
          : [{ "@type": "ListItem", position: 3, name: article.title, item: canonical }]),
      ],
    },
    {
      "@type": "BlogPosting",
      headline: article.title,
      description,
      image: ogImage,
      datePublished: publishedIso,
      dateModified: modifiedIso,
      author: { "@type": "Organization", name: article.author_name || "Naani Projects", url: SITE },
      publisher: {
        "@type": "Organization",
        name: "Naani Projects",
        logo: { "@type": "ImageObject", url: DEFAULT_OG },
      },
      mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
      ...(categoryName ? { articleSection: categoryName } : {}),
    },
  ];

  if (faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: faqs.map((f: any) => ({
        "@type": "Question",
        name: (f.q || f.question || "").trim(),
        acceptedAnswer: { "@type": "Answer", text: (f.a || f.answer || "").trim() },
      })),
    });
  }

  const safeJsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": graph,
  }).replace(/</g, "\\u003c");

  const bodyHtml = renderMarkdownToStaticHtml(article.content_body || "");

  const html = `<!doctype html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="robots" content="${robots}" />
  <link rel="canonical" href="${escapeHtml(canonical)}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(canonical)}" />
  <meta property="og:type" content="article" />
  <meta property="og:image" content="${escapeHtml(ogImage)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:site_name" content="Naani Projects" />
  <meta property="article:published_time" content="${escapeHtml(publishedIso)}" />
  <meta property="article:modified_time" content="${escapeHtml(modifiedIso)}" />
  ${categoryName ? `<meta property="article:section" content="${escapeHtml(categoryName)}" />` : ""}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:site" content="@NaaniProjects" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
  <script type="application/ld+json">${safeJsonLd}</script>
</head>
<body style="background:#090D16;color:#FAFAFA;font-family:Inter,system-ui,sans-serif;margin:0;padding:24px;">
  <main style="max-width:860px;margin:0 auto;">
    <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/blog">Blog</a> / <span>${escapeHtml(article.title)}</span></nav>
    <article>
      <h1>${escapeHtml(article.title)}</h1>
      ${article.subtitle ? `<p>${escapeHtml(article.subtitle)}</p>` : ""}
      ${article.featured_image_url ? `<img src="${escapeHtml(article.featured_image_url)}" alt="${escapeHtml(article.featured_image_alt || article.title)}" style="max-width:100%;height:auto;" />` : ""}
      <div>${bodyHtml}</div>
    </article>
  </main>
</body>
</html>`;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=3600");
  return res.status(200).send(html);
}
