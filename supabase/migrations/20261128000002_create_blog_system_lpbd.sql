-- ==============================================================================
-- Migration: 20261128000002_create_blog_system_lpbd.sql
-- Target Database: lpbdwmpglwdedqdiovqu (Master Repository & CRM)
-- Purpose: Create full AI-assisted blog CMS schema, SEO metadata, relational
--          internal linking, image registry, immutable publication history,
--          storage bucket ('blog-media'), and strict RBAC/RLS governance.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. BLOG CATEGORIES
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.blog_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  seo_title TEXT,
  meta_description TEXT,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_blog_categories_slug ON public.blog_categories(slug);
CREATE INDEX IF NOT EXISTS idx_blog_categories_order ON public.blog_categories(display_order, name);

DROP TRIGGER IF EXISTS blog_categories_set_updated_at ON public.blog_categories;
CREATE TRIGGER blog_categories_set_updated_at
  BEFORE UPDATE ON public.blog_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 2. BLOG TAGS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.blog_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_blog_tags_slug ON public.blog_tags(slug);

-- ------------------------------------------------------------------------------
-- 3. BLOG ARTICLES (CONTENT, SEO, INTERNAL LINKS, GOVERNANCE)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.blog_articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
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

  -- Publication Lifecycle & Approval Governance
  publish_status TEXT NOT NULL DEFAULT 'draft',
  approval_status TEXT NOT NULL DEFAULT 'pending',
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  approval_notes TEXT,
  published_at TIMESTAMPTZ,
  content_updated_at TIMESTAMPTZ,
  synchronization_status TEXT NOT NULL DEFAULT 'pending',
  last_synchronized_at TIMESTAMPTZ,
  last_synchronization_error TEXT,
  public_database_record_id UUID,

  -- Editorial / AI Drafting Provenance (LPBD-only, never synced to HADX)
  ai_source_summary TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT chk_blog_articles_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  CONSTRAINT chk_blog_articles_content_format CHECK (content_format IN ('markdown', 'html', 'blocks')),
  CONSTRAINT chk_blog_articles_publish_status CHECK (
    publish_status IN ('draft', 'in_review', 'approved', 'published', 'publication_failed', 'unpublished', 'archived')
  ),
  CONSTRAINT chk_blog_articles_approval_status CHECK (
    approval_status IN ('pending', 'approved', 'rejected')
  ),
  CONSTRAINT chk_blog_articles_sync_status CHECK (
    synchronization_status IN ('pending', 'synced', 'failed')
  )
);

CREATE INDEX IF NOT EXISTS idx_blog_articles_slug ON public.blog_articles(slug);
CREATE INDEX IF NOT EXISTS idx_blog_articles_category_id ON public.blog_articles(category_id);
CREATE INDEX IF NOT EXISTS idx_blog_articles_publish_status ON public.blog_articles(publish_status);
CREATE INDEX IF NOT EXISTS idx_blog_articles_approval_status ON public.blog_articles(approval_status);
CREATE INDEX IF NOT EXISTS idx_blog_articles_published_at ON public.blog_articles(published_at DESC);

DROP TRIGGER IF EXISTS blog_articles_set_updated_at ON public.blog_articles;
CREATE TRIGGER blog_articles_set_updated_at
  BEFORE UPDATE ON public.blog_articles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Governance trigger: prevent non-service-role clients from directly setting
-- publish_status = 'published', tampering with approval/published fields,
-- or modifying content after approval without re-approval.
-- NOTE: Must remain SECURITY INVOKER so current_user reflects the actual caller
-- ('authenticated'/'service_role' via PostgREST vs 'postgres' in direct migrations).
CREATE OR REPLACE FUNCTION public.enforce_blog_publishing_governance()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
  is_admin_caller BOOLEAN := (auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::public.app_role));
  content_changed BOOLEAN := false;
BEGIN
  -- Allow server-side service_role (Edge Functions) or direct superuser migrations (no JWT)
  IF jwt_role = 'service_role'
     OR current_user = 'service_role'
     OR (jwt_role = '' AND auth.uid() IS NULL AND current_user IN ('postgres', 'supabase_admin')) THEN
    RETURN NEW;
  END IF;

  -- Block direct client-side transition to 'published'
  IF NEW.publish_status = 'published' AND (TG_OP = 'INSERT' OR OLD.publish_status IS DISTINCT FROM 'published') THEN
    RAISE EXCEPTION 'Direct publishing is prohibited. Articles must be approved and published via the server-side publish-blog-article Edge Function.';
  END IF;

  -- Protect publication & synchronization fields from direct client tampering
  IF TG_OP = 'INSERT' THEN
    IF NOT is_admin_caller THEN
      IF NEW.approved_by IS NOT NULL
         OR NEW.approved_at IS NOT NULL
         OR NEW.approval_notes IS NOT NULL THEN
        RAISE EXCEPTION 'Only administrators may set approval metadata or notes.';
      END IF;

      IF NEW.approval_status IN ('approved', 'rejected') THEN
        RAISE EXCEPTION 'Only administrators may approve or reject blog articles.';
      END IF;
    END IF;

    IF NEW.published_at IS NOT NULL
       OR NEW.content_updated_at IS NOT NULL
       OR NEW.public_database_record_id IS NOT NULL
       OR NEW.last_synchronized_at IS NOT NULL
       OR NEW.synchronization_status IS DISTINCT FROM 'pending'
       OR NEW.last_synchronization_error IS NOT NULL THEN
      RAISE EXCEPTION 'Synchronization and publication fields are server-managed and cannot be supplied on insert.';
    END IF;

    NEW.published_at := NULL;
    NEW.content_updated_at := NULL;
    NEW.public_database_record_id := NULL;
    NEW.last_synchronized_at := NULL;
    NEW.synchronization_status := 'pending';
    NEW.last_synchronization_error := NULL;
    NEW.approved_by := NULL;
    NEW.approved_at := NULL;
    IF NOT is_admin_caller THEN
      NEW.approval_notes := NULL;
    END IF;
  ELSE
    IF NOT is_admin_caller AND (
      NEW.published_at IS DISTINCT FROM OLD.published_at
      OR NEW.content_updated_at IS DISTINCT FROM OLD.content_updated_at
      OR NEW.public_database_record_id IS DISTINCT FROM OLD.public_database_record_id
      OR NEW.last_synchronized_at IS DISTINCT FROM OLD.last_synchronized_at
      OR NEW.synchronization_status IS DISTINCT FROM OLD.synchronization_status
      OR NEW.last_synchronization_error IS DISTINCT FROM OLD.last_synchronization_error
    ) THEN
      RAISE EXCEPTION 'Synchronization and publication fields are server-managed and cannot be modified by clients.';
    END IF;

    NEW.published_at := OLD.published_at;
    NEW.content_updated_at := OLD.content_updated_at;
    NEW.public_database_record_id := OLD.public_database_record_id;
    NEW.last_synchronized_at := OLD.last_synchronized_at;
    NEW.synchronization_status := OLD.synchronization_status;
    NEW.last_synchronization_error := OLD.last_synchronization_error;
  END IF;

  -- Only admins may approve, reject, or alter approval status/metadata/notes
  IF NOT is_admin_caller THEN
    IF TG_OP = 'UPDATE' THEN
      IF NEW.approved_by IS DISTINCT FROM OLD.approved_by
         OR NEW.approved_at IS DISTINCT FROM OLD.approved_at
         OR NEW.approval_notes IS DISTINCT FROM OLD.approval_notes THEN
        RAISE EXCEPTION 'Only administrators may modify approval metadata or notes.';
      END IF;

      IF NEW.approval_status IS DISTINCT FROM OLD.approval_status THEN
        IF NEW.approval_status IN ('approved', 'rejected') THEN
          RAISE EXCEPTION 'Only administrators may approve or reject blog articles.';
        END IF;
        RAISE EXCEPTION 'Only administrators may change article approval status.';
      END IF;

      NEW.approved_by := OLD.approved_by;
      NEW.approved_at := OLD.approved_at;
      NEW.approval_notes := OLD.approval_notes;
    END IF;
  ELSE
    -- Admin explicitly approving or rejecting: manage authoritative server-side metadata
    IF NEW.approval_status = 'approved' AND (TG_OP = 'INSERT' OR OLD.approval_status IS DISTINCT FROM 'approved') THEN
      NEW.approved_by := auth.uid();
      NEW.approved_at := now();
    ELSIF TG_OP = 'UPDATE' AND NEW.approval_status IN ('rejected', 'pending') AND OLD.approval_status = 'approved' THEN
      NEW.approved_by := NULL;
      NEW.approved_at := NULL;
    END IF;
  END IF;

  -- Invalidate prior approval (and allow rejected draft revision) when a non-admin modifies content or submits for review
  IF TG_OP = 'UPDATE' AND NOT is_admin_caller THEN
    content_changed := (
      NEW.title IS DISTINCT FROM OLD.title OR
      NEW.slug IS DISTINCT FROM OLD.slug OR
      NEW.subtitle IS DISTINCT FROM OLD.subtitle OR
      NEW.excerpt IS DISTINCT FROM OLD.excerpt OR
      NEW.category_id IS DISTINCT FROM OLD.category_id OR
      NEW.content_format IS DISTINCT FROM OLD.content_format OR
      NEW.content_body IS DISTINCT FROM OLD.content_body OR
      NEW.content_blocks IS DISTINCT FROM OLD.content_blocks OR
      NEW.faqs IS DISTINCT FROM OLD.faqs OR
      NEW.featured_image_url IS DISTINCT FROM OLD.featured_image_url OR
      NEW.featured_image_alt IS DISTINCT FROM OLD.featured_image_alt OR
      NEW.seo_title IS DISTINCT FROM OLD.seo_title OR
      NEW.meta_description IS DISTINCT FROM OLD.meta_description OR
      NEW.canonical_url IS DISTINCT FROM OLD.canonical_url OR
      NEW.og_image_url IS DISTINCT FROM OLD.og_image_url OR
      NEW.focus_keyword IS DISTINCT FROM OLD.focus_keyword OR
      NEW.secondary_keywords IS DISTINCT FROM OLD.secondary_keywords OR
      NEW.noindex IS DISTINCT FROM OLD.noindex OR
      NEW.related_project_slugs IS DISTINCT FROM OLD.related_project_slugs OR
      NEW.related_location_slugs IS DISTINCT FROM OLD.related_location_slugs
    );

    IF content_changed AND OLD.approval_status = 'approved' THEN
      NEW.approval_status := 'pending';
      NEW.approved_by := NULL;
      NEW.approved_at := NULL;
      IF NEW.publish_status = 'approved' THEN
        NEW.publish_status := 'draft';
      END IF;
    ELSIF OLD.approval_status = 'rejected' AND (content_changed OR NEW.publish_status = 'in_review') THEN
      NEW.approval_status := 'pending';
      NEW.approved_by := NULL;
      NEW.approved_at := NULL;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_blog_articles_governance ON public.blog_articles;
CREATE TRIGGER trg_blog_articles_governance
  BEFORE INSERT OR UPDATE ON public.blog_articles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_blog_publishing_governance();

-- ------------------------------------------------------------------------------
-- 4. BLOG ARTICLE TAGS (MANY-TO-MANY)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.blog_article_tags (
  article_id UUID NOT NULL REFERENCES public.blog_articles(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES public.blog_tags(id) ON DELETE CASCADE,
  PRIMARY KEY (article_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_blog_article_tags_tag_id ON public.blog_article_tags(tag_id);

-- ------------------------------------------------------------------------------
-- 5. BLOG ARTICLE IMAGES (ALT TEXT & ASSET GOVERNANCE)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.blog_article_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_blog_image_role CHECK (role IN ('hero', 'og', 'inline', 'diagram')),
  CONSTRAINT chk_blog_image_alt_nonempty CHECK (length(trim(alt_text)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_blog_article_images_article_id ON public.blog_article_images(article_id, sort_order);

-- ------------------------------------------------------------------------------
-- 6. BLOG PUBLICATION HISTORY (IMMUTABLE AUDIT TRAIL)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.blog_publication_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES public.blog_articles(id) ON DELETE CASCADE,
  article_slug TEXT NOT NULL,
  action TEXT NOT NULL,
  from_status TEXT NOT NULL,
  to_status TEXT NOT NULL,
  performed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  performer_email TEXT,
  reason TEXT,
  content_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_blog_history_action CHECK (
    action IN (
      'create_draft', 'ai_enrich', 'edit_draft', 'submit_review',
      'approve', 'reject', 'publish_sync', 'update_published',
      'unpublish', 'archive'
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_blog_pub_history_article_id ON public.blog_publication_history(article_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_blog_pub_history_slug ON public.blog_publication_history(article_slug);

-- ------------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY & PERMISSIONS (LPBD MASTER)
-- ------------------------------------------------------------------------------
ALTER TABLE public.blog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_article_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_article_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_publication_history ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.blog_categories FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.blog_tags FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.blog_articles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.blog_article_tags FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.blog_article_images FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.blog_publication_history FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.blog_categories TO service_role;
GRANT ALL ON public.blog_tags TO service_role;
GRANT ALL ON public.blog_articles TO service_role;
GRANT ALL ON public.blog_article_tags TO service_role;
GRANT ALL ON public.blog_article_images TO service_role;
GRANT ALL ON public.blog_publication_history TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.blog_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.blog_tags TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.blog_articles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.blog_article_tags TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.blog_article_images TO authenticated;
GRANT SELECT, INSERT ON public.blog_publication_history TO authenticated;

-- Staff policies (admin + moderator)
DROP POLICY IF EXISTS "Staff can manage blog_categories" ON public.blog_categories;
CREATE POLICY "Staff can manage blog_categories"
  ON public.blog_categories FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')))
  WITH CHECK (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));

DROP POLICY IF EXISTS "Staff can manage blog_tags" ON public.blog_tags;
CREATE POLICY "Staff can manage blog_tags"
  ON public.blog_tags FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')))
  WITH CHECK (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));

DROP POLICY IF EXISTS "Staff can read blog_articles" ON public.blog_articles;
CREATE POLICY "Staff can read blog_articles"
  ON public.blog_articles FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));

DROP POLICY IF EXISTS "Staff can insert blog_articles" ON public.blog_articles;
CREATE POLICY "Staff can insert blog_articles"
  ON public.blog_articles FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
    AND publish_status IN ('draft', 'in_review')
    AND approval_status = 'pending'
  );

DROP POLICY IF EXISTS "Staff can update blog_articles" ON public.blog_articles;
CREATE POLICY "Staff can update blog_articles"
  ON public.blog_articles FOR UPDATE TO authenticated
  USING (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')))
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND publish_status <> 'published'
    AND (
      public.has_role(auth.uid(), 'admin')
      OR (
        public.has_role(auth.uid(), 'moderator')
        AND approval_status = 'pending'
        AND publish_status IN ('draft', 'in_review')
      )
    )
  );

DROP POLICY IF EXISTS "Admins can delete blog_articles" ON public.blog_articles;
CREATE POLICY "Admins can delete blog_articles"
  ON public.blog_articles FOR DELETE TO authenticated
  USING (auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Staff can manage blog_article_tags" ON public.blog_article_tags;
CREATE POLICY "Staff can manage blog_article_tags"
  ON public.blog_article_tags FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')))
  WITH CHECK (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));

DROP POLICY IF EXISTS "Staff can manage blog_article_images" ON public.blog_article_images;
CREATE POLICY "Staff can manage blog_article_images"
  ON public.blog_article_images FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')))
  WITH CHECK (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));

-- Append-only history for staff
DROP POLICY IF EXISTS "Staff can read blog_publication_history" ON public.blog_publication_history;
CREATE POLICY "Staff can read blog_publication_history"
  ON public.blog_publication_history FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));

DROP POLICY IF EXISTS "Staff can insert blog_publication_history" ON public.blog_publication_history;
CREATE POLICY "Staff can insert blog_publication_history"
  ON public.blog_publication_history FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND (
      (
        public.has_role(auth.uid(), 'moderator')
        AND action IN ('create_draft', 'ai_enrich', 'edit_draft', 'submit_review')
      )
      OR (
        public.has_role(auth.uid(), 'admin')
        AND action IN ('create_draft', 'ai_enrich', 'edit_draft', 'submit_review', 'approve', 'reject', 'archive')
      )
    )
  );

-- ------------------------------------------------------------------------------
-- 8. STORAGE BUCKET: blog-media (PUBLIC READ, STAFF-ONLY WRITE)
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'blog-media',
  'blog-media',
  true,
  20971520, -- 20 MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 20971520,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

DROP POLICY IF EXISTS "Public read blog-media" ON storage.objects;
CREATE POLICY "Public read blog-media"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'blog-media');

DROP POLICY IF EXISTS "Staff upload blog-media" ON storage.objects;
CREATE POLICY "Staff upload blog-media"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'blog-media'
    AND auth.uid() IS NOT NULL
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
    AND (storage.foldername(name))[1] = 'articles'
    AND lower(storage.extension(name)) = ANY (ARRAY['jpg', 'jpeg', 'png', 'webp', 'avif'])
  );

DROP POLICY IF EXISTS "Staff update blog-media" ON storage.objects;
CREATE POLICY "Staff update blog-media"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'blog-media'
    AND auth.uid() IS NOT NULL
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
  )
  WITH CHECK (
    bucket_id = 'blog-media'
    AND auth.uid() IS NOT NULL
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
    AND (storage.foldername(name))[1] = 'articles'
    AND lower(storage.extension(name)) = ANY (ARRAY['jpg', 'jpeg', 'png', 'webp', 'avif'])
  );

DROP POLICY IF EXISTS "Admins delete blog-media" ON storage.objects;
CREATE POLICY "Admins delete blog-media"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'blog-media'
    AND auth.uid() IS NOT NULL
    AND public.has_role(auth.uid(), 'admin')
  );

-- ------------------------------------------------------------------------------
-- 9. SEED DEFAULT REAL ESTATE BLOG CATEGORIES (IDEMPOTENT)
-- ------------------------------------------------------------------------------
INSERT INTO public.blog_categories (slug, name, description, seo_title, meta_description, display_order)
VALUES
  (
    'hyderabad-real-estate',
    'Hyderabad Real Estate',
    'In-depth market insights, infrastructure corridors, and residential growth trends across Hyderabad.',
    'Hyderabad Real Estate Insights & Market Trends | Naani Projects Blog',
    'Explore Hyderabad real estate market updates, ORR growth corridors, and residential property insights curated by Naani Projects.',
    1
  ),
  (
    'buyer-guides',
    'Buyer Guides',
    'Step-by-step checklists for evaluating flats, villas, RERA approvals, and home loans in Hyderabad.',
    'Hyderabad Home Buyer Guides & Checklists | Naani Projects Blog',
    'Practical homebuyer guides covering 2 BHK, 3 BHK, and villa buying checklists, carpet vs super built-up area, and home loans in Hyderabad.',
    2
  ),
  (
    'locality-spotlights',
    'Locality Spotlights',
    'Deep dives into Kokapet, Tellapur, Kompally, Miyapur, Narsingi, and emerging Hyderabad corridors.',
    'Hyderabad Locality Spotlights & Corridor Guides | Naani Projects Blog',
    'Compare Hyderabad residential micro-markets including Kokapet, Tellapur, Kompally, Miyapur, and Bachupally with Naani Projects.',
    3
  ),
  (
    'rera-and-legal',
    'RERA & Legal',
    'Telangana RERA registration checks, HMDA/GHMC approvals, and legal due diligence for homebuyers.',
    'TG RERA & Real Estate Legal Guides | Naani Projects Blog',
    'Learn how to verify TG RERA registrations, HMDA/GHMC permits, and property legal documents in Hyderabad.',
    4
  ),
  (
    'project-reviews',
    'Project Reviews',
    'Fact-checked reviews of gated communities, amenities, specifications, and connectivity in Hyderabad.',
    'Hyderabad Residential Project Reviews | Naani Projects Blog',
    'Read verified reviews of residential projects, layouts, clubhouses, and connectivity across Hyderabad.',
    5
  )
ON CONFLICT (slug) DO NOTHING;
