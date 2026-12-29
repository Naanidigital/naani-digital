#!/usr/bin/env node
/**
 * Dynamic sitemap generator for Naani Projects.
 * Pulls all projects from Supabase and writes:
 *   - public/sitemap.xml          (sitemap index)
 *   - public/sitemaps/projects.xml
 *   - public/sitemaps/static.xml
 *   - public/sitemaps/locations.xml
 *   - public/sitemaps/builders.xml
 *
 * Runs at build time (predeploy). No runtime dependency on Supabase.
 */
import { createClient } from "@supabase/supabase-js";
import { mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from "fs";
import { resolve } from "path";

const gatesPath = resolve("src/config/projectGates.ts");
const isBrigadeApproved = (existsSync(gatesPath) && /brigadeKompally:\s*true/.test(readFileSync(gatesPath, "utf8"))) || process.env.PUBLISH_BRIGADE_KOMPALLY === "true";
const isCasagrandApproved = (existsSync(gatesPath) && /casagrandEvon:\s*true/.test(readFileSync(gatesPath, "utf8"))) || process.env.PUBLISH_CASAGRAND_EVON === "true";
const isPrestigeApproved = (existsSync(gatesPath) && /prestigeKompally:\s*true/.test(readFileSync(gatesPath, "utf8"))) || process.env.PUBLISH_PRESTIGE_KOMPALLY === "true";

const SITE = "https://www.naani.in";
const IS_STAGING_MODE =
  process.env.STAGING_MODE === "true" || process.env.VITE_STAGING_MODE === "true";
const URL =
  process.env.VITE_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  (IS_STAGING_MODE ? "" : "https://hadxpgwzmvxqslcyykyw.supabase.co");
const KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  (IS_STAGING_MODE ? "" : "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhZHhwZ3d6bXZ4cXNsY3l5a3l3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgxMzM0MDAsImV4cCI6MjA5MzcwOTQwMH0.YKhaf3k4vtusmBi2HNbWh_OEnzaKozlD-DJYxVU2pes");

if (IS_STAGING_MODE) {
  if (!URL || !KEY) {
    throw new Error("[Staging Safety Guard] Missing staging SUPABASE_URL or ANON_KEY.");
  }
  if (URL.includes("hadxpgwzmvxqslcyykyw") || URL.includes("lpbdwmpglwdedqdiovqu")) {
    throw new Error("[Staging Safety Guard] Refusing production Supabase reference in staging mode.");
  }
}

const supabase = createClient(URL, KEY);

// lastmod is emitted ONLY from a real page-specific timestamp (projects.updated_at).
// Never fall back to the generation date — that would be a meaningless signal.
const urlEntry = (loc, { lastmod, changefreq = "weekly", priority = "0.7" } = {}) =>
  [
    `  <url>`,
    `    <loc>${loc}</loc>`,
    lastmod ? `    <lastmod>${lastmod}</lastmod>` : null,
    `    <changefreq>${changefreq}</changefreq>`,
    `    <priority>${priority}</priority>`,
    `  </url>`,
  ].filter(Boolean).join("\n");


const wrap = (entries) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;

// Only routes that return 200 (no redirects, no 404s, no parameter URLs).
const STATIC_URLS = [
  ["/", "1.00", "weekly"],
  ["/hyderabad", "0.98", "daily"],
  ["/hyderabad/2-bhk-flats", "0.95", "daily"],
  ["/hyderabad/3-bhk-flats", "0.95", "daily"],
  ["/guides/2-bhk-flats-in-hyderabad", "0.85", "monthly"],
  ["/guides/3-bhk-flats-in-hyderabad", "0.85", "monthly"],
  ["/projects", "0.90", "daily"],
  ["/projects/neo-towers-neopolis-kokapet", "0.90", "weekly"],
  ["/projects/trump-towers-hyderabad-kokapet", "0.90", "weekly"],
  ["/projects/canny-aravindam", "0.90", "weekly"],
  ["/projects/candeur-arbora", "0.90", "weekly"],
  ["/projects/aparna-serenity", "0.90", "weekly"],
  ["/projects/cybercity-stone-ridge", "0.90", "weekly"],
  ["/projects/vasavi-atlantis", "0.90", "weekly"],
  ["/projects/pavani-starlit-miyapur", "0.90", "weekly"],
  ["/projects/pavani-felicity-nizampet", "0.90", "weekly"],
  ["/projects/pavani-mirai-financial-district", "0.90", "weekly"],
  ["/projects/urbanrise-on-cloud-33-bachupally", "0.90", "weekly"],
  ["/projects/urbanrise-sky-habitat-miyapur", "0.90", "weekly"],
  ["/projects/sunyuga-vantara", "0.90", "weekly"],
  ["/projects/godrej-kukatpally-hyderabad", "0.90", "weekly"],
  ["/projects/godrej-regal-pavilion-rajendra-nagar-hyderabad", "0.90", "weekly"],
  ["/projects/godrej-epoque-neopolis-kokapet", "0.90", "weekly"],
  ...(isBrigadeApproved ? [["/projects/brigade-kompally", "0.90", "weekly"]] : []),
  ...(isCasagrandApproved ? [["/projects/casagrand-evon-kompally", "0.90", "weekly"]] : []),
  ...(isPrestigeApproved ? [["/projects/prestige-kompally", "0.90", "weekly"]] : []),
  ["/about-us", "0.7", "monthly"],
  ["/contact-us", "0.7", "monthly"],
  ["/list-your-property", "0.6", "monthly"],
  ["/privacy-policy", "0.5", "monthly"],
];


const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

(async () => {
  const { data: projects, error } = await supabase
    .from("projects")
    .select("slug, custom_page_path, location, builder, updated_at, featured, publish_status, source")
    .eq("publish_status", "published")
    .limit(5000);

  if (error) { console.error("[sitemap]", error); process.exit(1); }

  const outDir = resolve("public/sitemaps");
  mkdirSync(outDir, { recursive: true });

  const published = projects ?? [];

  // Projects sitemap (all published projects — custom page wins)
  const seen = new Set();
  const projectEntries = published
    .map((p) => {
      const path = p.custom_page_path || `/projects/${p.slug}`;
      if (!path || seen.has(path)) return null;
      seen.add(path);
      const lastmod = p.updated_at ? p.updated_at.slice(0, 10) : undefined;
      return urlEntry(`${SITE}${path}`, { lastmod, changefreq: "weekly", priority: p.featured ? "0.9" : "0.8" });
    })
    .filter(Boolean);
  writeFileSync(resolve(outDir, "projects.xml"), wrap(projectEntries));

  // Properties sitemap — user-submitted, published listings only
  const submittedEntries = published
    .filter((p) => p.source && p.source !== "internal")
    .map((p) => {
      const path = p.custom_page_path || `/property/${p.slug}`;
      const lastmod = p.updated_at ? p.updated_at.slice(0, 10) : undefined;
      return urlEntry(`${SITE}${path}`, { lastmod, changefreq: "weekly", priority: "0.7" });
    });
  if (submittedEntries.length) {
    writeFileSync(resolve(outDir, "properties.xml"), wrap(submittedEntries));
  } else {
    rmSync(resolve(outDir, "properties.xml"), { force: true });
  }

  // Locations sitemap
  const locations = Array.from(new Set([...published.map((p) => p.location), "Bowrampet"].filter(Boolean)));
  const locationEntries = locations.flatMap((loc) => {
    const slug = slugify(loc);
    return [
      urlEntry(`${SITE}/projects-in-${slug}`, { changefreq: "weekly", priority: "0.8" }),
      urlEntry(`${SITE}/hyderabad/${slug}/2-bhk-flats`, { changefreq: "weekly", priority: "0.8" }),
      urlEntry(`${SITE}/hyderabad/${slug}/3-bhk-flats`, { changefreq: "weekly", priority: "0.8" }),
    ];
  });
  writeFileSync(resolve(outDir, "locations.xml"), wrap(locationEntries));

  // Builders sitemap
  const builders = Array.from(new Set([...published.map((p) => p.builder), "Canny Life Spaces"].filter(Boolean)));
  const builderEntries = builders.map((b) =>
    urlEntry(`${SITE}/${slugify(b)}-projects-hyderabad`, { changefreq: "monthly", priority: "0.6" })
  );
  writeFileSync(resolve(outDir, "builders.xml"), wrap(builderEntries));

  // Static sitemap
  const staticEntries = STATIC_URLS.map(([p, pr, cf]) =>
    urlEntry(`${SITE}${p}`, { priority: pr, changefreq: cf })
  );
  writeFileSync(resolve(outDir, "static.xml"), wrap(staticEntries));

  // Blog sitemap (served dynamically via /api/blog-sitemap) & build-time prerender cache
  const blogXmlPath = resolve(outDir, "blog.xml");
  const blogCachePath = resolve("scripts/.blog-prerender-cache.json");
  // Remove static blog.xml so Vercel rewrites /sitemaps/blog.xml -> /api/blog-sitemap without shadowing
  rmSync(blogXmlPath, { force: true });

  let blogCount = 0;
  try {
    const blogUrl = IS_STAGING_MODE
      ? URL
      : (process.env.VITE_CRM_SUPABASE_URL || process.env.CRM_SUPABASE_URL || "https://lpbdwmpglwdedqdiovqu.supabase.co");
    const blogKey = IS_STAGING_MODE
      ? KEY
      : (process.env.VITE_CRM_SUPABASE_ANON_KEY || process.env.CRM_SUPABASE_ANON_KEY || "sb_publishable_utQg3elK6ABDBg2mREJRQg_cL3782kP");
    const blogClient = createClient(blogUrl, blogKey);
    const articlesTbl = IS_STAGING_MODE ? "blog_articles" : "public_blog_articles";
    const catsTbl = IS_STAGING_MODE ? "blog_categories" : "public_blog_categories";

    const { data: blogArticles, error: blogErr } = await blogClient
      .from(articlesTbl)
      .select(`
        id, slug, title, subtitle, excerpt, author_name, author_role, content_body, faqs,
        featured_image_url, featured_image_alt, seo_title, meta_description,
        canonical_url, og_image_url, focus_keyword, secondary_keywords,
        reading_time_minutes, published_at, content_updated_at, noindex,
        related_location_slugs,
        category:${catsTbl}(name, slug)
      `)
      .eq("publish_status", "published")
      .eq("noindex", false)
      .order("published_at", { ascending: false })
      .limit(2000);

    if (blogErr) {
      rmSync(blogCachePath, { force: true });
      const msg = blogErr.message || "";
      if (
        blogErr.code === "42P01" ||
        blogErr.code === "PGRST205" ||
        msg.includes("blog_articles")
      ) {
        console.warn("[sitemap] blog_articles table not provisioned on HADX yet; blog cache cleared.");
      } else {
        console.warn("[sitemap] blog query warning:", msg);
      }
    } else {
      const publishedBlogs = blogArticles ?? [];
      blogCount = publishedBlogs.length;
      if (publishedBlogs.length > 0) {
        writeFileSync(blogCachePath, JSON.stringify(publishedBlogs, null, 2));
      } else {
        rmSync(blogCachePath, { force: true });
      }
    }
  } catch (e) {
    rmSync(blogCachePath, { force: true });
    console.warn("[sitemap] skipped blog cache generation:", e?.message || e);
  }

  // Sitemap index (no lastmod — no authoritative per-sitemap timestamp)
  const indexFiles = ["static.xml", "projects.xml", "locations.xml", "builders.xml", "blog.xml"];
  if (submittedEntries.length) indexFiles.splice(2, 0, "properties.xml");
  const index =
`<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexFiles.map((f) => `  <sitemap><loc>${SITE}/sitemaps/${f}</loc></sitemap>`).join("\n")}
</sitemapindex>
`;
  writeFileSync(resolve("public/sitemap.xml"), index);


  console.log(`[sitemap] wrote ${projectEntries.length} projects (${submittedEntries.length} user-submitted), ${locations.length} locations, ${builders.length} builders, ${blogCount} blog articles.`);
})();

