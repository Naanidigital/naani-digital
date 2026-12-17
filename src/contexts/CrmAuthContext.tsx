import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { User, Session } from "@supabase/supabase-js";
import { crmSupabase } from "@/integrations/supabase/crmClient";
import { clearPwaCachesOnSignOut } from "@/lib/pwa";
import type { StaffProfile } from "@/types/crm";

export type CrmRole = "admin" | "moderator" | "agent" | "user";

const ROLE_PRIORITY: Record<CrmRole, number> = {
  admin: 1,
  moderator: 2,
  agent: 3,
  user: 4,
};

interface CrmAuthContextType {
  user: User | null;
  session: Session | null;
  role: CrmRole | null;
  staffProfile: StaffProfile | null;
  isActive: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  canAssignLeads: boolean;
  canExportLeads: boolean;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshRole: () => Promise<void>;
}

const CrmAuthContext = createContext<CrmAuthContextType | undefined>(undefined);

export const CrmAuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<CrmRole | null>(null);
  const [staffProfile, setStaffProfile] = useState<StaffProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchStaffAccess = useCallback(
    async (userId: string): Promise<{ role: CrmRole | null; profile: StaffProfile | null }> => {
      try {
        const [rolesRes, profileRes] = await Promise.all([
          crmSupabase
            .from("user_roles")
            .select("role")
            .eq("user_id", userId),
          crmSupabase
            .from("staff_profiles")
            .select("user_id, email, full_name, phone, role, is_active, is_default_owner, created_at, updated_at")
            .eq("user_id", userId)
            .maybeSingle(),
        ]);

        if (rolesRes.error) {
          console.warn("[CRM Auth] Error fetching user role:", rolesRes.error.message);
        }

        const rows = (rolesRes.data ?? []) as Array<{ role: CrmRole }>;
        rows.sort((a, b) => (ROLE_PRIORITY[a.role] ?? 99) - (ROLE_PRIORITY[b.role] ?? 99));
        const primaryRole = rows[0]?.role ?? null;

        if (profileRes.error) {
          console.warn("[CRM Auth] Error fetching staff_profiles:", profileRes.error.message);
          return { role: primaryRole, profile: null };
        }

        const profile = (profileRes.data as StaffProfile | null) ?? null;
        return { role: primaryRole ?? profile?.role ?? null, profile };
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.warn("[CRM Auth] Failed to query staff access:", msg);
        return { role: null, profile: null };
      }
    },
    []
  );

  const applyAccess = useCallback(
    async (userId: string, mountedCheck: () => boolean = () => true) => {
      const { role: nextRole, profile } = await fetchStaffAccess(userId);
      if (!mountedCheck()) return;
      setRole(nextRole);
      setStaffProfile(profile);
    },
    [fetchStaffAccess]
  );

  const refreshRole = useCallback(async () => {
    if (!user) {
      setRole(null);
      setStaffProfile(null);
      return;
    }
    await applyAccess(user.id);
  }, [user, applyAccess]);

  useEffect(() => {
    let isMounted = true;

    // Check active session
    crmSupabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!isMounted) return;

      const isDevPreview =
        import.meta.env.DEV &&
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("preview") === "true";

      if (isDevPreview && !session) {
        try {
          const { data: signInData, error: signInError } =
            await crmSupabase.auth.signInWithPassword({
              email: "staff@naani.in",
              password: "StagingPassword123!",
            });
          if (!signInError && signInData.session) {
            setSession(signInData.session);
            setUser(signInData.session.user);
            await applyAccess(signInData.session.user.id, () => isMounted);
            if (isMounted) setIsLoading(false);
            return;
          }
        } catch {
          // fallback to local preview state
        }
        setUser({ id: "dev-preview-admin", email: "staff@naani.in" } as User);
        setRole("admin");
        setStaffProfile({
          user_id: "dev-preview-admin",
          email: "staff@naani.in",
          full_name: "Dev Preview Admin",
          phone: null,
          role: "admin",
          is_active: true,
          is_default_owner: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
        setIsLoading(false);
        return;
      }

      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        await applyAccess(session.user.id, () => isMounted);
      }
      if (isMounted) setIsLoading(false);
    });

    // Listen to auth state transitions
    const {
      data: { subscription },
    } = crmSupabase.auth.onAuthStateChange(async (_event, session) => {
      if (!isMounted) return;
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        await applyAccess(session.user.id, () => isMounted);
      } else {
        setRole(null);
        setStaffProfile(null);
      }
      if (isMounted) setIsLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [applyAccess]);

  const signIn = async (email: string, password: string) => {
    setIsLoading(true);
    const { data, error } = await crmSupabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setIsLoading(false);
      return { error };
    }

    if (data.user) {
      await applyAccess(data.user.id);
    }
    setIsLoading(false);
    return { error: null };
  };

  const signOut = async () => {
    setIsLoading(true);
    await clearPwaCachesOnSignOut();
    await crmSupabase.auth.signOut();
    setUser(null);
    setSession(null);
    setRole(null);
    setStaffProfile(null);
    setIsLoading(false);
  };

  // Fail closed if staff_profiles is missing or marked inactive
  const isActive = Boolean(staffProfile?.is_active);
  const isAdmin = isActive && role === "admin";
  const isStaff = isActive && (role === "admin" || role === "moderator" || role === "agent");
  const canAssignLeads = isAdmin;
  const canExportLeads = isActive && (role === "admin" || role === "moderator");

  return (
    <CrmAuthContext.Provider
      value={{
        user,
        session,
        role,
        staffProfile,
        isActive,
        isAdmin,
        isStaff,
        canAssignLeads,
        canExportLeads,
        isLoading,
        signIn,
        signOut,
        refreshRole,
      }}
    >
      {children}
    </CrmAuthContext.Provider>
  );
};

export const useCrmAuth = (): CrmAuthContextType => {
  const context = useContext(CrmAuthContext);
  if (!context) {
    throw new Error("useCrmAuth must be used within a CrmAuthProvider");
  }
  return context;
};
