-- ==============================================================================
-- Migration: 20261128000003_create_blog_system_hadx.sql
-- Target Database: hadxpgwzmvxqslcyykyw (Public Website Read Database)
-- Purpose: Public read-only tables for published blog articles, categories,
--          tags, and article images. Exclusively written by service_role
--          from the publish-blog-article Edge Function after explicit approval.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. Public Blog Categories
CREATE TABLE IF NOT EXISTS public.blog_categories (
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

CREATE INDEX IF NOT EXISTS idx_hadx_blog_categories_slug ON public.blog_categories(slug);

-- 2. Public Blog Tags
CREATE TABLE IF NOT EXISTS public.blog_tags (
  id UUID PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hadx_blog_tags_slug ON public.blog_tags(slug);

-- 3. Public Published Blog Articles (no draft/AI internal fields)
CREATE TABLE IF NOT EXISTS public.blog_articles (
  id UUID PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT,
  excerpt TEXT,
  category_id UUID REFERENCES public.blog_categories(id) ON DELETE SET NULL,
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

  -- SEO Metadata
  seo_title TEXT,
  meta_description TEXT,
  canonical_url TEXT,
  og_image_url TEXT,
  focus_keyword TEXT,
  secondary_keywords TEXT[] NOT NULL DEFAULT '{}',
  noindex BOOLEAN NOT NULL DEFAULT false,
  schema_override JSONB NOT NULL DEFAULT '{}'::jsonb,

  -- Internal Linking Relations
  related_project_slugs TEXT[] NOT NULL DEFAULT '{}',
  related_location_slugs TEXT[] NOT NULL DEFAULT '{}',
  related_article_ids UUID[] NOT NULL DEFAULT '{}',

  -- Public Status & Dates
  publish_status TEXT NOT NULL DEFAULT 'published',
  published_at TIMESTAMPTZ NOT NULL,
  content_updated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT chk_hadx_blog_published_only CHECK (publish_status = 'published')
);

CREATE INDEX IF NOT EXISTS idx_hadx_blog_articles_slug ON public.blog_articles(slug);
CREATE INDEX IF NOT EXISTS idx_hadx_blog_articles_category_id ON public.blog_articles(category_id);
CREATE INDEX IF NOT EXISTS idx_hadx_blog_articles_published_at ON public.blog_articles(published_at DESC);

DROP TRIGGER IF EXISTS hadx_blog_articles_set_updated_at ON public.blog_articles;
CREATE TRIGGER hadx_blog_articles_set_updated_at
  BEFORE UPDATE ON public.blog_articles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Public Article-Tag Join
CREATE TABLE IF NOT EXISTS public.blog_article_tags (
  article_id UUID NOT NULL REFERENCES public.blog_articles(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES public.blog_tags(id) ON DELETE CASCADE,
  PRIMARY KEY (article_id, tag_id)
);

-- 5. Public Article Images
CREATE TABLE IF NOT EXISTS public.blog_article_images (
  id UUID PRIMARY KEY,
  article_id UUID NOT NULL REFERENCES public.blog_articles(id) ON DELETE CASCADE,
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

CREATE INDEX IF NOT EXISTS idx_hadx_blog_images_article_id ON public.blog_article_images(article_id, sort_order);

-- 6. Strict Public-Read-Only RLS & Grants
ALTER TABLE public.blog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_article_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_article_images ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.blog_categories FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.blog_tags FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.blog_articles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.blog_article_tags FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.blog_article_images FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.blog_categories TO service_role;
GRANT ALL ON public.blog_tags TO service_role;
GRANT ALL ON public.blog_articles TO service_role;
GRANT ALL ON public.blog_article_tags TO service_role;
GRANT ALL ON public.blog_article_images TO service_role;

GRANT SELECT ON public.blog_categories TO anon, authenticated;
GRANT SELECT ON public.blog_tags TO anon, authenticated;
GRANT SELECT ON public.blog_articles TO anon, authenticated;
GRANT SELECT ON public.blog_article_tags TO anon, authenticated;
GRANT SELECT ON public.blog_article_images TO anon, authenticated;

DROP POLICY IF EXISTS "Public can read blog_categories" ON public.blog_categories;
CREATE POLICY "Public can read blog_categories"
  ON public.blog_categories FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public can read blog_tags" ON public.blog_tags;
CREATE POLICY "Public can read blog_tags"
  ON public.blog_tags FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public can read published blog_articles" ON public.blog_articles;
CREATE POLICY "Public can read published blog_articles"
  ON public.blog_articles FOR SELECT TO anon, authenticated
  USING (publish_status = 'published' AND published_at IS NOT NULL);

DROP POLICY IF EXISTS "Public can read blog_article_tags" ON public.blog_article_tags;
CREATE POLICY "Public can read blog_article_tags"
  ON public.blog_article_tags FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.blog_articles a
      WHERE a.id = article_id AND a.publish_status = 'published'
    )
  );

DROP POLICY IF EXISTS "Public can read blog_article_images" ON public.blog_article_images;
CREATE POLICY "Public can read blog_article_images"
  ON public.blog_article_images FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.blog_articles a
      WHERE a.id = article_id AND a.publish_status = 'published'
    )
  );
