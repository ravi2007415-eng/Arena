"use client";

import { useEffect, useState } from "react";
import { Download, RefreshCw, X } from "lucide-react";
import { useArena } from "./ArenaProvider";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "arena_install_dismissed_v1";

export function PwaRegistrar() {
  const { locale } = useArena();
  const ta = locale === "ta";
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;

    const hadController = !!navigator.serviceWorker.controller;
    const onControllerChange = () => {
      // A newer service worker took control after an update; offer a refresh.
      if (hadController) setUpdateReady(true);
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Registration may be skipped in private/insecure contexts.
    });
    return () => navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
  }, []);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      try {
        if (localStorage.getItem(DISMISS_KEY) === "1") return;
      } catch {
        // Storage unavailable: still allow installing for this session.
      }
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (!standalone) setInstallEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => setInstallEvent(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismissInstall = () => {
    setInstallEvent(null);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Ignore storage failures.
    }
  };

  const install = async () => {
    if (!installEvent) return;
    const prompt = installEvent;
    setInstallEvent(null);
    await prompt.prompt().catch(() => undefined);
    await prompt.userChoice.catch(() => undefined);
  };

  if (!installEvent && !updateReady) return null;

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+4.25rem)] z-50 mx-auto flex max-w-sm flex-col gap-2 lg:inset-x-auto lg:right-5 lg:bottom-5 lg:mx-0">
      {updateReady && (
        <div role="status" className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-line bg-[var(--surface)] p-3 text-sm shadow-xl">
          <RefreshCw size={18} className="shrink-0 text-link" aria-hidden="true" />
          <p className="min-w-0 flex-1 text-xs font-semibold">
            {ta ? "Arena புதுப்பிக்கப்பட்டது. புதிய அம்சங்களைப் பயன்படுத்தப் புதுப்பிக்கவும்." : "Arena was updated. Refresh to load the latest version."}
          </p>
          <button type="button" onClick={() => window.location.reload()} className="arena-btn shrink-0">
            {ta ? "புதுப்பி" : "Refresh"}
          </button>
        </div>
      )}
      {installEvent && (
        <div role="region" aria-label={ta ? "Arena செயலியை நிறுவு" : "Install Arena app"} className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-line bg-[var(--surface)] p-3 text-sm shadow-xl">
          <Download size={18} className="shrink-0 text-link" aria-hidden="true" />
          <p className="min-w-0 flex-1 text-xs font-semibold">
            {ta ? "Arena-ஐ முகப்புத் திரையில் செயலியாக நிறுவுங்கள்." : "Install Arena on your home screen for quick access and offline use."}
          </p>
          <button type="button" onClick={() => void install()} className="arena-btn shrink-0 bg-action text-white">
            {ta ? "நிறுவு" : "Install"}
          </button>
          <button type="button" onClick={dismissInstall} aria-label={ta ? "மூடு" : "Dismiss"} className="grid size-11 shrink-0 place-items-center rounded-full">
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
