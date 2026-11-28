-- ==============================================================================
-- Migration: 20261128000004_create_public_blog_mirror_lpbd.sql
-- Target Database: lpbdwmpglwdedqdiovqu (Master Repository & CRM)
-- Purpose: Create strict public-read-only blog mirror tables (public_blog_*)
--          inside LPBD so public /blog, /api/blog-sitemap, and /api/blog-og
--          read ONLY explicitly published articles without ever granting anon
--          access to CRM drafts, approval notes, history, or private tables.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.public_blog_categories (
  id UUID PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  seo_title TEXT,
  meta_description TEXT,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_public_blog_categories_slug ON public.public_blog_categories(slug);

CREATE TABLE IF NOT EXISTS public.public_blog_tags (
  id UUID PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_public_blog_tags_slug ON public.public_blog_tags(slug);

CREATE TABLE IF NOT EXISTS public.public_blog_articles (
  id UUID PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT,
  excerpt TEXT,
  category_id UUID REFERENCES public.public_blog_categories(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL DEFAULT 'Naani Projects Editorial',
  author_role TEXT DEFAULT 'Hyderabad Real Estate Advisory',
  content_format TEXT NOT NULL DEFAULT 'markdown',
  content_body TEXT NOT NULL DEFAULT '',
  content_blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
  toc_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  faqs JSONB NOT NULL DEFAULT '[]'::jsonb,
  featured_image_url TEXT,
  featured_image_alt TEXT,
  reading_time_minutes INT NOT NULL DEFAULT 5,
  seo_title TEXT,
  meta_description TEXT,
  canonical_url TEXT,
  og_image_url TEXT,
  focus_keyword TEXT,
  secondary_keywords TEXT[] NOT NULL DEFAULT '{}',
  noindex BOOLEAN NOT NULL DEFAULT false,
  schema_override JSONB NOT NULL DEFAULT '{}'::jsonb,
  related_project_slugs TEXT[] NOT NULL DEFAULT '{}',
  related_location_slugs TEXT[] NOT NULL DEFAULT '{}',
  related_article_ids UUID[] NOT NULL DEFAULT '{}',
  publish_status TEXT NOT NULL DEFAULT 'published',
  published_at TIMESTAMPTZ NOT NULL,
  content_updated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_public_blog_published_only CHECK (publish_status = 'published')
);

CREATE INDEX IF NOT EXISTS idx_public_blog_articles_slug ON public.public_blog_articles(slug);
CREATE INDEX IF NOT EXISTS idx_public_blog_articles_category_id ON public.public_blog_articles(category_id);
CREATE INDEX IF NOT EXISTS idx_public_blog_articles_published_at ON public.public_blog_articles(published_at DESC);

DROP TRIGGER IF EXISTS public_blog_articles_set_updated_at ON public.public_blog_articles;
CREATE TRIGGER public_blog_articles_set_updated_at
  BEFORE UPDATE ON public.public_blog_articles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.public_blog_article_tags (
  article_id UUID NOT NULL REFERENCES public.public_blog_articles(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES public.public_blog_tags(id) ON DELETE CASCADE,
  PRIMARY KEY (article_id, tag_id)
);

CREATE TABLE IF NOT EXISTS public.public_blog_article_images (
  id UUID PRIMARY KEY,
  article_id UUID NOT NULL REFERENCES public.public_blog_articles(id) ON DELETE CASCADE,
  storage_bucket TEXT NOT NULL DEFAULT 'blog-media',
  storage_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'inline',
  alt_text TEXT NOT NULL,
  caption TEXT,
  width INT,
  height INT,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_public_blog_images_article_id ON public.public_blog_article_images(article_id, sort_order);

-- Strict public-read-only security (mirroring HADX isolation)
ALTER TABLE public.public_blog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.public_blog_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.public_blog_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.public_blog_article_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.public_blog_article_images ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.public_blog_categories FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_blog_tags FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_blog_articles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_blog_article_tags FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_blog_article_images FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.public_blog_categories TO service_role;
GRANT ALL ON public.public_blog_tags TO service_role;
GRANT ALL ON public.public_blog_articles TO service_role;
GRANT ALL ON public.public_blog_article_tags TO service_role;
GRANT ALL ON public.public_blog_article_images TO service_role;

GRANT SELECT ON public.public_blog_categories TO anon, authenticated;
GRANT SELECT ON public.public_blog_tags TO anon, authenticated;
GRANT SELECT ON public.public_blog_articles TO anon, authenticated;
GRANT SELECT ON public.public_blog_article_tags TO anon, authenticated;
GRANT SELECT ON public.public_blog_article_images TO anon, authenticated;

DROP POLICY IF EXISTS "Public can read public_blog_categories" ON public.public_blog_categories;
CREATE POLICY "Public can read public_blog_categories"
  ON public.public_blog_categories FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public can read public_blog_tags" ON public.public_blog_tags;
CREATE POLICY "Public can read public_blog_tags"
  ON public.public_blog_tags FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public can read published public_blog_articles" ON public.public_blog_articles;
CREATE POLICY "Public can read published public_blog_articles"
  ON public.public_blog_articles FOR SELECT TO anon, authenticated
  USING (publish_status = 'published' AND published_at IS NOT NULL);

DROP POLICY IF EXISTS "Public can read public_blog_article_tags" ON public.public_blog_article_tags;
CREATE POLICY "Public can read public_blog_article_tags"
  ON public.public_blog_article_tags FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.public_blog_articles a
      WHERE a.id = article_id AND a.publish_status = 'published'
    )
  );

DROP POLICY IF EXISTS "Public can read public_blog_article_images" ON public.public_blog_article_images;
CREATE POLICY "Public can read public_blog_article_images"
  ON public.public_blog_article_images FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.public_blog_articles a
      WHERE a.id = article_id AND a.publish_status = 'published'
    )
  );
