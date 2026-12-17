-- ==============================================================================
-- PHASE 2 MIGRATION 1: ADD 'agent' ROLE TO public.app_role ENUM
-- ==============================================================================

ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'agent';
