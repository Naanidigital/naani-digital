import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { ShieldAlert, LogOut, ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export const CrmGuard: React.FC = () => {
  const { user, isStaff, staffProfile, isLoading, signOut } = useCrmAuth();
  const location = useLocation();

  const isDevPreview =
    import.meta.env.DEV &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("preview") === "true";

  if (isDevPreview) {
    return <Outlet />;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center text-[#64748B]">
        <Loader2 className="w-10 h-10 text-[#0F172A] animate-spin mb-4" />
        <p className="text-sm font-medium tracking-wide text-[#172033]">Authenticating CRM Staff Access...</p>
      </div>
    );
  }

  // 1. Unauthenticated: Redirect to dedicated CRM login screen
  if (!user) {
    const nextPath = location.pathname + location.search;
    return <Navigate to={`/crm/login?next=${encodeURIComponent(nextPath)}`} replace />;
  }

  // 2. Authenticated but unauthorized or inactive staff profile
  if (!isStaff) {
    const isDeactivated = Boolean(staffProfile && !staffProfile.is_active);
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-2xl p-8 text-center shadow-sm">
          <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto mb-5 border border-red-200">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-[#172033] mb-2">
            {isDeactivated ? "Account Inactive (403)" : "Access Denied (403)"}
          </h1>
          <p className="text-sm text-[#64748B] mb-6">
            {isDeactivated ? (
              <>
                Your CRM staff account (<span className="font-semibold text-[#172033]">{user.email}</span>) has been deactivated. Contact an administrator to restore access.
              </>
            ) : (
              <>
                You are signed in as <span className="font-semibold text-[#172033]">{user.email}</span>, but your account does not have active authorization to access the Naani Projects CRM.
              </>
            )}
          </p>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600 mb-6">
            Required Permission: active <code className="text-slate-900 font-semibold">public.staff_profiles</code> with <span className="text-amber-700 font-mono font-semibold">admin</span>, <span className="text-amber-700 font-mono font-semibold">moderator</span>, or <span className="text-amber-700 font-mono font-semibold">agent</span> role in <code className="text-slate-900 font-semibold">public.user_roles</code>.
          </div>
          <div className="flex flex-col gap-3">
            <Button
              variant="outline"
              className="w-full bg-white border-slate-300 text-[#172033] hover:bg-slate-50"
              onClick={() => signOut()}
            >
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out &amp; Switch Account
            </Button>
            <Button
              variant="ghost"
              className="w-full text-[#64748B] hover:text-[#172033] hover:bg-slate-100"
              onClick={() => (window.location.href = "/")}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Return to Naani.in
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // 3. Authorized staff: Render CRM routes
  return <Outlet />;
};
