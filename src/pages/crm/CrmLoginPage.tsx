import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { Lock, Mail, AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const CrmLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next") || "/crm";
  const { signIn, user, isStaff } = useCrmAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // If already logged in as staff, immediately redirect
  React.useEffect(() => {
    if (user && isStaff) {
      navigate(next, { replace: true });
    }
  }, [user, isStaff, navigate, next]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const { error } = await signIn(email.trim(), password);
      if (error) {
        setErrorMessage(error.message || "Failed to sign in. Please verify your credentials.");
      } else {
        navigate(next, { replace: true });
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "An unexpected error occurred during sign-in."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-12 sm:px-6 lg:px-8 text-[#172033]">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center px-4">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white border border-slate-200 shadow-sm mb-4 p-1.5">
          <img
            src="/icons/crm-icon-192.png"
            alt="Naani Projects"
            className="w-full h-full object-contain rounded-xl"
          />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-[#172033]">
          Naani Projects CRM
        </h1>
        <p className="mt-2 text-sm text-[#64748B]">
          Authorized Staff &amp; Real Estate Operator Portal
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl py-8 px-6 sm:px-10 shadow-sm">
          {errorMessage && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-red-700 text-sm">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <Label htmlFor="crm-email" className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Staff Email
              </Label>
              <div className="mt-1.5 relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="h-4 w-4" />
                </div>
                <Input
                  id="crm-email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="name@naani.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10 h-11 bg-[#F8FAFC] border-[#E2E8F0] focus:border-[#0F172A] text-[#172033] placeholder:text-slate-400 rounded-xl"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="crm-password" className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Password
              </Label>
              <div className="mt-1.5 relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="h-4 w-4" />
                </div>
                <Input
                  id="crm-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 h-11 bg-[#F8FAFC] border-[#E2E8F0] focus:border-[#0F172A] text-[#172033] placeholder:text-slate-400 rounded-xl"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-11 bg-[#0F172A] hover:bg-slate-800 text-white font-semibold rounded-xl shadow-xs transition-all mt-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Verifying Credentials...
                </>
              ) : (
                <>
                  Sign In to CRM
                  <ArrowRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-100 text-center">
            <p className="text-xs text-[#64748B]">
              Connected Backend:{" "}
              <code className="text-[#172033] font-mono font-semibold">
                {(import.meta.env.VITE_CRM_SUPABASE_URL || "https://lpbdwmpglwdedqdiovqu.supabase.co")
                  .replace(/^https?:\/\//, "")
                  .split(".")[0]}
              </code>
            </p>
            <p className="text-xs text-[#64748B] mt-1">
              Public visitors may return to{" "}
              <a href="/" className="text-[#0F172A] font-medium hover:underline">
                naani.in
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
