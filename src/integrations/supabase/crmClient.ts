import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

/**
 * Isolated Supabase client exclusively for the Naani Projects CRM (/crm).
 * Connects directly to the new primary production backend: lpbdwmpglwdedqdiovqu.
 *
 * Architecture Safeguards:
 * 1. Uses dedicated environment variables (VITE_CRM_SUPABASE_URL, VITE_CRM_SUPABASE_ANON_KEY).
 * 2. Uses a distinct localStorage key ('naani_crm_auth_session') to prevent session collisions
 *    with public website users.
 * 3. Never touches or replaces the legacy website client (src/integrations/supabase/client.ts).
 * 4. Never exposes the Supabase service-role key.
 */

const IS_STAGING_MODE = import.meta.env.VITE_STAGING_MODE === "true";

const CRM_SUPABASE_URL = IS_STAGING_MODE
  ? (import.meta.env.VITE_CRM_SUPABASE_URL || "")
  : (import.meta.env.VITE_CRM_SUPABASE_URL || "https://lpbdwmpglwdedqdiovqu.supabase.co");

const CRM_SUPABASE_ANON_KEY =
  import.meta.env.VITE_CRM_SUPABASE_ANON_KEY || "";

export const IS_CRM_STAGING =
  IS_STAGING_MODE || CRM_SUPABASE_URL.includes("bhwoenqfxbgkbrsmahjt");

export const CRM_PROJECT_REF = (() => {
  const match = CRM_SUPABASE_URL.match(/^https?:\/\/([a-z0-9]+)\.supabase\.co/i);
  if (match?.[1]) return match[1];
  return IS_CRM_STAGING ? "bhwoenqfxbgkbrsmahjt" : "lpbdwmpglwdedqdiovqu";
})();

export { CRM_SUPABASE_URL };

if (IS_STAGING_MODE) {
  if (!CRM_SUPABASE_URL || !CRM_SUPABASE_ANON_KEY) {
    throw new Error(
      "[Staging Safety Guard] Missing VITE_CRM_SUPABASE_URL or VITE_CRM_SUPABASE_ANON_KEY while VITE_STAGING_MODE=true."
    );
  }
  if (
    CRM_SUPABASE_URL.includes("lpbdwmpglwdedqdiovqu") ||
    CRM_SUPABASE_URL.includes("hadxpgwzmvxqslcyykyw")
  ) {
    throw new Error(
      "[Staging Safety Guard] Refusing production CRM Supabase reference while VITE_STAGING_MODE=true."
    );
  }
}

if (!CRM_SUPABASE_ANON_KEY && typeof window !== "undefined") {
  console.warn(
    "[CRM Client] VITE_CRM_SUPABASE_ANON_KEY is not configured. Please supply the anon key in your environment."
  );
}

export const crmSupabase = createClient<Database>(
  CRM_SUPABASE_URL,
  CRM_SUPABASE_ANON_KEY,
  {
    auth: {
      storageKey: "naani_crm_auth_session",
      storage: typeof window !== "undefined" ? window.localStorage : undefined,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);
