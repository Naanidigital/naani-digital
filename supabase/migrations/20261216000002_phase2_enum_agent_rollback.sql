-- ==============================================================================
-- ROLLBACK NOTE FOR: 20261216000002_phase2_enum_agent.sql
-- PostgreSQL does not support ALTER TYPE ... DROP VALUE without recreating the enum.
-- Because enum additions are unused once 20261216000003 rollback is run,
-- keeping 'agent' on public.app_role is harmless and non-destructive.
-- If an account was given 'agent' in user_roles during staging testing, reassign or remove:
-- DELETE FROM public.user_roles WHERE role::text = 'agent';
-- ==============================================================================
SELECT 1;
