"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export type PwaOsType = "android" | "ios" | "desktop";

interface PwaContextValue {
  mounted: boolean;
  isStandalone: boolean;
  osType: PwaOsType;
  isInAppBrowser: boolean;
  canPromptInstall: boolean;
  justInstalled: boolean;
  platformLabel: string;
  triggerInstallPrompt: () => Promise<"accepted" | "dismissed" | "unavailable">;
}

const PwaContext = createContext<PwaContextValue>({
  mounted: false,
  isStandalone: false,
  osType: "desktop",
  isInAppBrowser: false,
  canPromptInstall: false,
  justInstalled: false,
  platformLabel: "unknown",
  triggerInstallPrompt: async () => "unavailable",
});

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    nav.standalone === true ||
    document.referrer.startsWith("android-app://")
  );
}

function detectOsType(): PwaOsType {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  const isIos =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isIos) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

function detectInAppBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /WhatsApp|FBAN|FBAV|Instagram|Line\/|Telegram|; wv\)/i.test(ua);
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [osType, setOsType] = useState<PwaOsType>("desktop");
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [justInstalled, setJustInstalled] = useState(false);

  useEffect(() => {
    setMounted(true);
    setIsStandalone(detectStandalone());
    setOsType(detectOsType());
    setIsInAppBrowser(detectInAppBrowser());

    // Registrasi Service Worker untuk syarat installability PWA
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Abaikan jika browser/origin tidak mengizinkan SW (mis. HTTP non-localhost)
      });
    }

    const mq = window.matchMedia("(display-mode: standalone)");
    const handleDisplayChange = () => {
      setIsStandalone(detectStandalone());
    };
    mq.addEventListener?.("change", handleDisplayChange);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setJustInstalled(true);
      setIsStandalone(detectStandalone());
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      mq.removeEventListener?.("change", handleDisplayChange);
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const triggerInstallPrompt = useCallback(async (): Promise<
    "accepted" | "dismissed" | "unavailable"
  > => {
    if (!deferredPrompt) return "unavailable";
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
        setJustInstalled(true);
      }
      return choice.outcome;
    } catch {
      return "unavailable";
    }
  }, [deferredPrompt]);

  const platformLabel = `${osType}-${isStandalone ? "standalone" : "browser"}`;

  return (
    <PwaContext.Provider
      value={{
        mounted,
        isStandalone,
        osType,
        isInAppBrowser,
        canPromptInstall: deferredPrompt !== null,
        justInstalled,
        platformLabel,
        triggerInstallPrompt,
      }}
    >
      {children}
    </PwaContext.Provider>
  );
}

export function usePwaStatus() {
  return useContext(PwaContext);
}
