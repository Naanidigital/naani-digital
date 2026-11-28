import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import SEOHead from "@/components/SEOHead";
import {
  fetchPublishedBlogArticles,
  fetchPublishedBlogCategories,
} from "@/lib/blogApi";
import type { BlogArticle, BlogCategory } from "@/types/blog";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronRight,
  Clock,
  MessageCircle,
  Phone,
  Search,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const SITE = "https://www.naani.in";
const WA = "https://wa.me/919493943946";

const BlogIndexPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [articles, setArticles] = useState<BlogArticle[]>([]);
  const [categories, setCategories] = useState<BlogCategory[]>([]);
  const selectedCategory = searchParams.get("category") || "all";
  const setSelectedCategory = (catSlug: string) => {
    if (catSlug === "all") {
      searchParams.delete("category");
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ category: catSlug }, { replace: true });
    }
  };
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchPublishedBlogArticles(), fetchPublishedBlogCategories()])
      .then(([arts, cats]) => {
        setArticles(arts);
        setCategories(cats);
      })
      .catch((err) => {
        console.warn("[BlogIndexPage] Could not fetch blog data:", err?.message);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return articles.filter((a) => {
      if (selectedCategory !== "all" && a.category?.slug !== selectedCategory) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          a.title.toLowerCase().includes(q) ||
          (a.excerpt || "").toLowerCase().includes(q) ||
          (a.focus_keyword || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [articles, selectedCategory, search]);

  const featured = filtered[0];
  const rest = filtered.slice(1);

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
          { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE}/blog` },
        ],
      },
      {
        "@type": "Blog",
        "@id": `${SITE}/blog#blog`,
        url: `${SITE}/blog`,
        name: "Naani Projects Blog — Hyderabad Real Estate Insights",
        description:
          "Verified Hyderabad real estate buyer guides, RERA checklists, locality spotlights, and residential project insights from Naani Projects.",
        publisher: {
          "@type": "Organization",
          name: "Naani Projects",
          url: SITE,
        },
      },
    ],
  };

  return (
    <>
      <SEOHead
        title="Hyderabad Real Estate Blog & Buyer Guides | Naani Projects"
        description="Explore Hyderabad real estate market insights, RERA checklists, locality guides for Kokapet, Tellapur & Kompally, and expert homebuying tips from Naani Projects."
        canonicalUrl={`${SITE}/blog`}
        keywords="Hyderabad real estate blog, home buying guide Hyderabad, TG RERA checklist, Kokapet real estate, Kompally apartments, Naani Projects blog"
        structuredData={structuredData}
      />

      {/* Breadcrumb & Hero */}
      <section className="pt-28 pb-12 bg-gradient-to-b from-background via-card/40 to-background border-b border-border/40">
        <div className="container mx-auto px-4 max-w-6xl">
          <nav aria-label="Breadcrumb" className="text-xs sm:text-sm text-muted-foreground mb-5">
            <ol className="flex items-center gap-1.5">
              <li>
                <Link to="/" className="hover:text-primary transition-colors">
                  Home
                </Link>
              </li>
              <ChevronRight className="w-3.5 h-3.5" />
              <li className="text-foreground font-semibold">Blog</li>
            </ol>
          </nav>

          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary text-xs font-bold uppercase tracking-widest">
              <BookOpen className="w-3.5 h-3.5" /> Naani Projects Editorial
            </span>
            <h1 className="text-3xl sm:text-5xl font-bold leading-tight text-foreground">
              Hyderabad Real Estate <span className="text-gold-gradient">Insights &amp; Guides</span>
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
              Practical homebuyer checklists, TG RERA verification guides, and corridor analyses across Kokapet, Tellapur, Kompally, Miyapur, and West Hyderabad.
            </p>
          </div>

          {/* Search & Category Filter */}
          <div className="mt-8 flex flex-col md:flex-row gap-4 md:items-center justify-between">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedCategory("all")}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  selectedCategory === "all"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card text-muted-foreground border-border/50 hover:border-primary/50"
                }`}
              >
                All Articles
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.slug)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                    selectedCategory === cat.slug
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card text-muted-foreground border-border/50 hover:border-primary/50"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search articles..."
                aria-label="Search blog articles"
                className="pl-9 bg-card border-border/50"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Articles Listing */}
      <section className="py-12 md:py-16">
        <div className="container mx-auto px-4 max-w-6xl space-y-12">
          {loading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-96 rounded-2xl" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="glass-card p-10 text-center space-y-4">
              <BookOpen className="w-10 h-10 text-primary mx-auto" />
              <h2 className="text-2xl font-bold text-foreground">
                Articles Publishing Soon
              </h2>
              <p className="text-sm text-muted-foreground max-w-lg mx-auto">
                Our editorial team is curating verified Hyderabad real estate guides and corridor insights. Meanwhile, explore active RERA-registered projects or speak with an advisor.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Button asChild className="bg-gradient-gold text-primary-foreground font-semibold">
                  <Link to="/projects">Explore Hyderabad Projects</Link>
                </Button>
                <Button asChild variant="outline" className="border-primary/40 text-primary">
                  <Link to="/hyderabad">Hyderabad Property Hub</Link>
                </Button>
              </div>
            </div>
          ) : (
            <>
              {/* Featured Lead Article */}
              {featured && (
                <Link
                  to={`/blog/${featured.slug}`}
                  className="group grid lg:grid-cols-2 gap-6 items-center glass-card overflow-hidden p-4 sm:p-6 transition-all"
                >
                  <div className="aspect-video w-full overflow-hidden rounded-xl bg-secondary">
                    <img
                      src={featured.featured_image_url || "/naani-projects-logo.png"}
                      alt={featured.featured_image_alt || featured.title}
                      fetchPriority="high"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="space-y-4 p-2">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      {featured.category?.name && (
                        <span className="px-2.5 py-0.5 rounded-full bg-primary/15 text-primary font-semibold border border-primary/30">
                          {featured.category.name}
                        </span>
                      )}
                      {featured.published_at && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-primary" />
                          {new Date(featured.published_at).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-primary" />
                        {featured.reading_time_minutes} min read
                      </span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-foreground group-hover:text-primary transition-colors">
                      {featured.title}
                    </h2>
                    {featured.excerpt && (
                      <p className="text-sm sm:text-base text-muted-foreground line-clamp-3 leading-relaxed">
                        {featured.excerpt}
                      </p>
                    )}
                    <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                      Read Full Guide <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                </Link>
              )}

              {/* Article Grid */}
              {rest.length > 0 && (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-7">
                  {rest.map((article) => (
                    <Link
                      key={article.id}
                      to={`/blog/${article.slug}`}
                      className="group glass-card overflow-hidden flex flex-col transition-all"
                    >
                      <div className="aspect-video w-full overflow-hidden bg-secondary">
                        <img
                          src={article.featured_image_url || "/naani-projects-logo.png"}
                          alt={article.featured_image_alt || article.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            {article.category?.name && (
                              <span className="text-primary font-semibold">
                                {article.category.name}
                              </span>
                            )}
                            <span>·</span>
                            <span>{article.reading_time_minutes} min read</span>
                          </div>
                          <h3 className="text-lg font-bold text-foreground group-hover:text-primary transition-colors line-clamp-2">
                            {article.title}
                          </h3>
                          {article.excerpt && (
                            <p className="text-sm text-muted-foreground line-clamp-3">
                              {article.excerpt}
                            </p>
                          )}
                        </div>
                        <div className="pt-2 border-t border-border/30 flex items-center justify-between text-xs text-muted-foreground">
                          <span>
                            {article.published_at
                              ? new Date(article.published_at).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })
                              : ""}
                          </span>
                          <span className="text-primary font-semibold inline-flex items-center gap-1">
                            Read <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Advisor CTA */}
          <div className="p-8 rounded-3xl bg-gradient-to-br from-amber-950/30 via-card to-background border border-primary/30 text-center space-y-4">
            <h2 className="text-2xl font-bold text-foreground">
              Looking for Verified Properties in Hyderabad?
            </h2>
            <p className="text-sm text-muted-foreground max-w-xl mx-auto">
              Compare TG RERA-registered apartments, villas, and gated communities or book a free guided site visit with Naani Projects.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <Button asChild className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                <a
                  href={`${WA}?text=${encodeURIComponent(
                    "Hi Naani Projects, I read your blog and would like property recommendations in Hyderabad."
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
        </div>
      </section>
    </>
  );
};

export default BlogIndexPage;
