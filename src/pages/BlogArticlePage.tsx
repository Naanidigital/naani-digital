import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import SEOHead from "@/components/SEOHead";
import FAQSection from "@/components/FAQSection";
import ProjectCard from "@/components/ProjectCard";
import { BlogContentRenderer } from "@/components/blog/BlogContentRenderer";
import {
  fetchPublishedBlogArticleBySlug,
  fetchRelatedPublishedArticles,
} from "@/lib/blogApi";
import { extractTocFromMarkdown } from "@/lib/blogMarkdown";
import { fetchProjects, type DBProject } from "@/lib/projectsApi";
import { HYDERABAD_LOCATIONS } from "@/config/seoKeywords";
import { titleCase } from "@/lib/seoSlug";
import type { BlogArticle } from "@/types/blog";
import NotFound from "@/pages/NotFound";
import {
  ArrowRight,
  Building2,
  Calendar,
  ChevronDown,
  ChevronRight,
  Clock,
  List,
  MapPin,
  MessageCircle,
  Phone,
  Tag,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const SITE = "https://www.naani.in";
const WA = "https://wa.me/919493943946";

const BlogArticlePage = () => {
  const { slug = "" } = useParams<{ slug: string }>();
  const [article, setArticle] = useState<BlogArticle | null>(null);
  const [relatedArticles, setRelatedArticles] = useState<BlogArticle[]>([]);
  const [relatedProjects, setRelatedProjects] = useState<DBProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setArticle(null);
    setRelatedArticles([]);
    setRelatedProjects([]);

    fetchPublishedBlogArticleBySlug(slug)
      .then(async (found) => {
        if (!active) return;
        setArticle(found);
        if (!found) return;

        const [relArts, allProjects] = await Promise.all([
          fetchRelatedPublishedArticles(found, 3).catch(() => []),
          found.related_project_slugs?.length
            ? fetchProjects().catch(() => [])
            : Promise.resolve([]),
        ]);
        if (!active) return;
        setRelatedArticles(relArts);

        if (found.related_project_slugs?.length && allProjects.length > 0) {
          const wanted = new Set(found.related_project_slugs);
          const matched = allProjects.filter(
            (p) =>
              wanted.has(p.slug) ||
              (p.custom_page_path &&
                wanted.has(p.custom_page_path.replace(/^\/projects\//, "")))
          );
          setRelatedProjects(matched.slice(0, 6));
        }
      })
      .catch((err) => {
        console.warn("[BlogArticlePage] Fetch failed:", err?.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const tocItems = useMemo(() => {
    if (!article) return [];
    if (Array.isArray(article.toc_items) && article.toc_items.length > 0) {
      return article.toc_items;
    }
    return extractTocFromMarkdown(article.content_body || "");
  }, [article]);

  const validFaqs = useMemo(() => {
    if (!article || !Array.isArray(article.faqs)) return [];
    return article.faqs.filter((f) => Boolean(f?.q?.trim() && f?.a?.trim()));
  }, [article]);

  if (loading) {
    return (
      <div className="pt-28 pb-16 container mx-auto px-4 max-w-5xl space-y-6">
        <Skeleton className="h-6 w-64" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-80 w-full rounded-2xl" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!article) {
    return <NotFound />;
  }

  const canonicalUrl = article.canonical_url || `${SITE}/blog/${article.slug}`;
  const seoTitle = article.seo_title || `${article.title} | Naani Projects`;
  const seoDescription =
    article.meta_description ||
    article.excerpt ||
    `Read ${article.title} on Naani Projects — Hyderabad Real Estate Insights.`;
  const ogImage =
    article.og_image_url ||
    article.featured_image_url ||
    `${SITE}/naani-projects-logo.png`;
  const publishedIso = article.published_at || article.created_at;
  const modifiedIso = article.content_updated_at || publishedIso;
  const tagNames = (article.tags || []).map((t) => t.name);

  const breadcrumbItems = [
    { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
    { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE}/blog` },
    ...(article.category
      ? [
          {
            "@type": "ListItem",
            position: 3,
            name: article.category.name,
            item: `${SITE}/blog?category=${encodeURIComponent(article.category.slug)}`,
          },
          {
            "@type": "ListItem",
            position: 4,
            name: article.title,
            item: canonicalUrl,
          },
        ]
      : [
          {
            "@type": "ListItem",
            position: 3,
            name: article.title,
            item: canonicalUrl,
          },
        ]),
  ];

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbItems,
      },
      {
        "@type": "BlogPosting",
        headline: article.title,
        description: seoDescription,
        image: ogImage,
        datePublished: publishedIso,
        dateModified: modifiedIso,
        author: {
          "@type": "Organization",
          name: article.author_name || "Naani Projects",
          url: SITE,
        },
        publisher: {
          "@type": "Organization",
          name: "Naani Projects",
          logo: {
            "@type": "ImageObject",
            url: `${SITE}/naani-projects-logo.png`,
          },
        },
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": canonicalUrl,
        },
        ...(article.category?.name ? { articleSection: article.category.name } : {}),
        ...(article.focus_keyword || tagNames.length > 0
          ? {
              keywords: [article.focus_keyword, ...tagNames]
                .filter(Boolean)
                .join(", "),
            }
          : {}),
      },
    ],
  };

  return (
    <>
      <SEOHead
        title={seoTitle}
        description={seoDescription}
        canonicalUrl={canonicalUrl}
        keywords={[article.focus_keyword, ...(article.secondary_keywords || []), ...tagNames]
          .filter(Boolean)
          .join(", ")}
        ogImage={ogImage}
        ogType="article"
        robots={article.noindex ? "noindex,nofollow" : "index,follow"}
        articlePublishedTime={publishedIso}
        articleModifiedTime={modifiedIso}
        articleSection={article.category?.name}
        articleTags={tagNames}
        structuredData={structuredData}
      />

      <article className="pt-28 pb-16">
        {/* Header */}
        <header className="container mx-auto px-4 max-w-5xl space-y-6 pb-10 border-b border-border/40">
          <nav aria-label="Breadcrumb" className="text-xs sm:text-sm text-muted-foreground">
            <ol className="flex items-center gap-1.5 flex-wrap">
              <li>
                <Link to="/" className="hover:text-primary transition-colors">
                  Home
                </Link>
              </li>
              <ChevronRight className="w-3.5 h-3.5" />
              <li>
                <Link to="/blog" className="hover:text-primary transition-colors">
                  Blog
                </Link>
              </li>
              {article.category && (
                <>
                  <ChevronRight className="w-3.5 h-3.5" />
                  <li>
                    <Link
                      to={`/blog?category=${encodeURIComponent(article.category.slug)}`}
                      className="text-primary hover:underline font-medium"
                    >
                      {article.category.name}
                    </Link>
                  </li>
                </>
              )}
              <ChevronRight className="w-3.5 h-3.5" />
              <li className="text-foreground font-semibold line-clamp-1">{article.title}</li>
            </ol>
          </nav>

          <div className="space-y-4">
            {article.category && (
              <span className="inline-block px-3.5 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary text-xs font-bold uppercase tracking-widest">
                {article.category.name}
              </span>
            )}
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold leading-tight text-foreground">
              {article.title}
            </h1>
            {article.subtitle && (
              <p className="text-lg sm:text-xl text-muted-foreground leading-relaxed">
                {article.subtitle}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 text-foreground font-medium">
              <User className="w-4 h-4 text-primary" />
              {article.author_name || "Naani Projects Editorial"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-primary" />
              Published{" "}
              {new Date(publishedIso).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </span>
            {modifiedIso && modifiedIso.slice(0, 10) !== publishedIso.slice(0, 10) && (
              <span className="inline-flex items-center gap-1.5">
                Updated{" "}
                {new Date(modifiedIso).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-primary" />
              {article.reading_time_minutes} min read
            </span>
          </div>

          {article.featured_image_url && (
            <div className="aspect-video w-full overflow-hidden rounded-2xl border border-border/50 bg-card shadow-xl">
              <img
                src={article.featured_image_url}
                alt={article.featured_image_alt || article.title}
                fetchPriority="high"
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </header>

        {/* Body + Sticky TOC */}
        <div className="container mx-auto px-4 max-w-6xl pt-10">
          {/* Mobile Collapsible TOC */}
          {tocItems.length > 0 && (
            <div className="lg:hidden mb-8 rounded-2xl border border-border/50 bg-card/70 overflow-hidden">
              <button
                type="button"
                onClick={() => setMobileTocOpen((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between text-sm font-semibold text-foreground"
              >
                <span className="inline-flex items-center gap-2">
                  <List className="w-4 h-4 text-primary" /> Table of Contents
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-primary transition-transform ${
                    mobileTocOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {mobileTocOpen && (
                <nav className="px-4 pb-4 space-y-2 border-t border-border/30 pt-3">
                  {tocItems.map((item) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      onClick={() => setMobileTocOpen(false)}
                      className={`block text-xs hover:text-primary transition-colors ${
                        item.level === 3
                          ? "pl-4 text-muted-foreground"
                          : "text-foreground/90 font-medium"
                      }`}
                    >
                      {item.text}
                    </a>
                  ))}
                </nav>
              )}
            </div>
          )}

          <div className="grid lg:grid-cols-12 gap-10 items-start">
            {/* Desktop Sticky TOC */}
            {tocItems.length > 0 && (
              <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 sticky top-24">
                <div className="rounded-2xl border border-border/50 bg-card/70 p-5 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-2">
                    <List className="w-4 h-4" /> In This Guide
                  </div>
                  <nav className="space-y-2">
                    {tocItems.map((item) => (
                      <a
                        key={item.id}
                        href={`#${item.id}`}
                        className={`block text-xs leading-5 hover:text-primary transition-colors ${
                          item.level === 3
                            ? "pl-3 text-muted-foreground border-l border-border/50"
                            : "text-foreground/90 font-medium"
                        }`}
                      >
                        {item.text}
                      </a>
                    ))}
                  </nav>
                </div>
              </aside>
            )}

            {/* Main Prose */}
            <div
              className={
                tocItems.length > 0
                  ? "lg:col-span-8 xl:col-span-9"
                  : "lg:col-span-10 lg:col-start-2"
              }
            >
              <BlogContentRenderer content={article.content_body} />

              {/* Tags */}
              {article.tags && article.tags.length > 0 && (
                <div className="mt-10 pt-6 border-t border-border/40 flex flex-wrap items-center gap-2">
                  <Tag className="w-4 h-4 text-primary mr-1" />
                  {article.tags.map((t) => (
                    <span
                      key={t.id}
                      className="px-3 py-1 rounded-full text-xs bg-card border border-border/60 text-muted-foreground"
                    >
                      #{t.name}
                    </span>
                  ))}
                </div>
              )}

              {/* Related Locations Internal Links */}
              {article.related_location_slugs &&
                article.related_location_slugs.length > 0 && (
                  <div className="mt-10 p-6 rounded-2xl bg-card/70 border border-border/50 space-y-4">
                    <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                      <MapPin className="w-5 h-5 text-primary" />
                      Explore Related Hyderabad Corridors
                    </h2>
                    <div className="flex flex-wrap gap-2.5">
                      {article.related_location_slugs.map((locSlug) => {
                        const locMeta = HYDERABAD_LOCATIONS.find(
                          (l) => l.slug === locSlug
                        );
                        const label = locMeta?.name || titleCase(locSlug);
                        return (
                          <Link
                            key={locSlug}
                            to={`/projects-in-${locSlug}`}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-secondary/70 hover:bg-primary/15 border border-border/50 hover:border-primary/40 text-xs font-semibold text-foreground hover:text-primary transition-colors"
                          >
                            Projects in {label} <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
            </div>
          </div>
        </div>

        {/* Related Projects */}
        {relatedProjects.length > 0 && (
          <section className="container mx-auto px-4 max-w-6xl pt-16">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground flex items-center gap-2.5">
                <Building2 className="w-6 h-6 text-primary" />
                Featured Hyderabad Projects Mentioned
              </h2>
              <Link
                to="/projects"
                className="text-xs sm:text-sm font-semibold text-primary hover:underline"
              >
                View All Projects →
              </Link>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-7">
              {relatedProjects.map((p, idx) => (
                <ProjectCard key={p.id} project={p} index={idx} />
              ))}
            </div>
          </section>
        )}

        {/* FAQs */}
        {validFaqs.length > 0 && (
          <div className="pt-8">
            <FAQSection items={validFaqs} pageUrl={canonicalUrl} />
          </div>
        )}

        {/* Related Articles */}
        {relatedArticles.length > 0 && (
          <section className="container mx-auto px-4 max-w-6xl pt-12">
            <h2 className="text-2xl font-bold text-foreground mb-6">
              Related Articles
            </h2>
            <div className="grid md:grid-cols-3 gap-6">
              {relatedArticles.map((rel) => (
                <Link
                  key={rel.id}
                  to={`/blog/${rel.slug}`}
                  className="group glass-card overflow-hidden flex flex-col"
                >
                  <div className="aspect-video overflow-hidden bg-secondary">
                    <img
                      src={rel.featured_image_url || "/naani-projects-logo.png"}
                      alt={rel.featured_image_alt || rel.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="p-4 space-y-2">
                    <div className="text-xs text-primary font-semibold">
                      {rel.category?.name || "Real Estate Guide"}
                    </div>
                    <h3 className="font-bold text-foreground group-hover:text-primary transition-colors line-clamp-2">
                      {rel.title}
                    </h3>
                    <div className="text-xs text-muted-foreground">
                      {rel.reading_time_minutes} min read
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Advisor CTA */}
        <section className="container mx-auto px-4 max-w-4xl pt-14">
          <div className="p-8 rounded-3xl bg-gradient-to-br from-amber-950/35 via-card to-background border border-primary/30 text-center space-y-4">
            <h2 className="text-2xl font-bold text-foreground">
              Need Personalized Guidance on Hyderabad Properties?
            </h2>
            <p className="text-sm text-muted-foreground max-w-xl mx-auto">
              Connect with a Naani Projects advisor for verified TG RERA details, floor plans, and complimentary site visits.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <Button asChild className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                <a
                  href={`${WA}?text=${encodeURIComponent(
                    `Hi Naani Projects, I just read "${article.title}" and would like property guidance.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle className="w-4 h-4 mr-2" /> WhatsApp Advisor
                </a>
              </Button>
              <Button asChild variant="outline" className="border-primary/40 text-primary">
                <a href="tel:+919493943946">
                  <Phone className="w-4 h-4 mr-2" /> Call +91 94939 43946
                </a>
              </Button>
            </div>
          </div>
        </section>
      </article>
    </>
  );
};

export default BlogArticlePage;
