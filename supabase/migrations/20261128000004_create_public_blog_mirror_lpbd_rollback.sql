-- ==============================================================================
-- Rollback Migration: 20261128000004_create_public_blog_mirror_lpbd_rollback.sql
-- ==============================================================================

DROP TABLE IF EXISTS public.public_blog_article_images CASCADE;
DROP TABLE IF EXISTS public.public_blog_article_tags CASCADE;
DROP TABLE IF EXISTS public.public_blog_articles CASCADE;
DROP TABLE IF EXISTS public.public_blog_tags CASCADE;
DROP TABLE IF EXISTS public.public_blog_categories CASCADE;
