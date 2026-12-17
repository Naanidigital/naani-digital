import React, { useEffect, useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";
import { isRunningStandalonePwa } from "@/lib/pwa";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_STORAGE_KEY = "naani_crm_install_dismissed_v1";

export const CrmInstallAppControl: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const isIos =
    typeof window !== "undefined" &&
    /iphone|ipad|ipod/i.test(window.navigator.userAgent);

  useEffect(() => {
    setIsStandalone(isRunningStandalonePwa());
    try {
      if (window.localStorage.getItem(DISMISS_STORAGE_KEY) === "1") {
        setDismissed(true);
      }
    } catch {
      // ignore storage errors
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
      setHelpOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (isStandalone || dismissed) return null;

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, "1");
    } catch {
      // ignore
    }
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "dismissed") {
        try {
          window.localStorage.setItem(DISMISS_STORAGE_KEY, "1");
        } catch {
          // ignore
        }
        setDismissed(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setHelpOpen(true);
  };

  return (
    <>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 text-xs font-medium text-[#0F172A] bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors"
        >
          <Download className="w-3.5 h-3.5 text-amber-600" />
          Install CRM App
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          title="Dismiss install suggestion"
          className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/70"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="border-slate-200 bg-white text-[#172033] max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[#172033]">
              <Smartphone className="w-4 h-4 text-amber-600" />
              Install Naani Projects CRM
            </DialogTitle>
            <DialogDescription className="text-[#64748B]">
              Add Naani CRM to your home screen or desktop for fast standalone access at /crm.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-xs text-slate-600 py-1">
            {isIos ? (
              <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 space-y-1.5">
                <div className="font-semibold text-[#172033]">iPhone / iPad (Safari):</div>
                <p>1. Tap the <Share className="inline w-3.5 h-3.5 text-sky-600 mx-0.5" /> <strong>Share</strong> icon in Safari&apos;s toolbar.</p>
                <p>2. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
                <p>3. Confirm <strong>Naani CRM</strong> and tap <strong>Add</strong>.</p>
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 space-y-1.5">
                <div className="font-semibold text-[#172033]">Android Chrome / Desktop:</div>
                <p>1. Open the browser menu (<strong>⋮</strong>) or address bar install icon.</p>
                <p>2. Select <strong>Install app</strong> / <strong>Add to Home screen</strong>.</p>
                <p>3. On iPhone Safari, tap <strong>Share → Add to Home Screen</strong>.</p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setHelpOpen(false)}
              className="bg-white border-slate-300 text-[#172033] hover:bg-slate-50"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
