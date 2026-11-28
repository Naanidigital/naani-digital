-- ==============================================================================
-- Rollback Migration: 20261128000003_create_blog_system_hadx_rollback.sql
-- Target Database: hadxpgwzmvxqslcyykyw (Public Website Read Database)
-- ==============================================================================

DROP TABLE IF EXISTS public.blog_article_images CASCADE;
DROP TABLE IF EXISTS public.blog_article_tags CASCADE;
DROP TABLE IF EXISTS public.blog_articles CASCADE;
DROP TABLE IF EXISTS public.blog_tags CASCADE;
DROP TABLE IF EXISTS public.blog_categories CASCADE;
