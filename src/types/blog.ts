export type BlogPublishStatus =
  | "draft"
  | "in_review"
  | "approved"
  | "published"
  | "publication_failed"
  | "unpublished"
  | "archived";

export type BlogApprovalStatus = "pending" | "approved" | "rejected";

export interface BlogCategory {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  seo_title: string | null;
  meta_description: string | null;
  display_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface BlogTag {
  id: string;
  slug: string;
  name: string;
  created_at?: string;
}

export interface BlogTocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface BlogFaqItem {
  q: string;
  a: string;
}

export interface BlogArticleImage {
  id: string;
  article_id: string;
  storage_bucket: string;
  storage_path: string;
  public_url: string;
  role: "hero" | "og" | "inline" | "diagram";
  alt_text: string;
  caption: string | null;
  width: number | null;
  height: number | null;
  sort_order: number;
  created_at?: string;
}

export interface BlogPublicationHistoryEntry {
  id: string;
  article_id: string;
  article_slug: string;
  action: string;
  from_status: string;
  to_status: string;
  performed_by: string | null;
  performer_email: string | null;
  reason: string | null;
  content_snapshot?: Record<string, unknown>;
  created_at: string;
}

export interface BlogArticle {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  excerpt: string | null;
  category_id: string | null;
  category?: BlogCategory | null;
  tags?: BlogTag[];
  author_name: string;
  author_role: string | null;
  content_format: "markdown" | "html" | "blocks";
  content_body: string;
  content_blocks?: unknown[];
  toc_items: BlogTocItem[];
  faqs: BlogFaqItem[];
  featured_image_url: string | null;
  featured_image_alt: string | null;
  reading_time_minutes: number;

  // SEO metadata
  seo_title: string | null;
  meta_description: string | null;
  canonical_url: string | null;
  og_image_url: string | null;
  focus_keyword: string | null;
  secondary_keywords: string[];
  noindex: boolean;
  schema_override?: Record<string, unknown>;

  // Internal links
  related_project_slugs: string[];
  related_location_slugs: string[];
  related_article_ids: string[];

  // Governance & dates
  publish_status: BlogPublishStatus;
  approval_status?: BlogApprovalStatus;
  approved_by?: string | null;
  approved_at?: string | null;
  approval_notes?: string | null;
  published_at: string | null;
  content_updated_at: string | null;
  synchronization_status?: "pending" | "synced" | "failed";
  last_synchronized_at?: string | null;
  last_synchronization_error?: string | null;
  ai_source_summary?: string | null;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}
