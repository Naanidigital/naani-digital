-- ==============================================================================
-- Rollback Migration: 20261128000002_create_blog_system_lpbd_rollback.sql
-- Target Database: lpbdwmpglwdedqdiovqu (Master Repository & CRM)
-- ==============================================================================

DROP POLICY IF EXISTS "Admins delete blog-media" ON storage.objects;
DROP POLICY IF EXISTS "Staff update blog-media" ON storage.objects;
DROP POLICY IF EXISTS "Staff upload blog-media" ON storage.objects;
DROP POLICY IF EXISTS "Public read blog-media" ON storage.objects;

DROP TRIGGER IF EXISTS trg_blog_articles_governance ON public.blog_articles;
DROP FUNCTION IF EXISTS public.enforce_blog_publishing_governance();

DROP TABLE IF EXISTS public.blog_publication_history CASCADE;
DROP TABLE IF EXISTS public.blog_article_images CASCADE;
DROP TABLE IF EXISTS public.blog_article_tags CASCADE;
DROP TABLE IF EXISTS public.blog_articles CASCADE;
DROP TABLE IF EXISTS public.blog_tags CASCADE;
DROP TABLE IF EXISTS public.blog_categories CASCADE;

-- Storage bucket 'blog-media' is intentionally preserved on rollback if objects exist.
-- To purge manually after emptying objects: DELETE FROM storage.buckets WHERE id = 'blog-media';
