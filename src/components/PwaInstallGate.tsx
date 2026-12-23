"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  LogOut,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
} from "lucide-react";
import { usePwaStatus } from "@/components/PwaProvider";

const DEV_BYPASS_KEY = "bbpom_pwa_dev_bypass";
const IS_DEV_ENV = process.env.NODE_ENV !== "production";

export default function PwaInstallGate({
  disabled = false,
}: {
  disabled?: boolean;
}) {
  const router = useRouter();
  const {
    mounted,
    isStandalone,
    osType,
    isInAppBrowser,
    canPromptInstall,
    justInstalled,
    platformLabel,
    triggerInstallPrompt,
  } = usePwaStatus();

  const [devBypassed, setDevBypassed] = useState(false);
  const [promptFeedback, setPromptFeedback] = useState<string | null>(null);
  const [installing, setInstalling] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const lastReportedRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (!mounted) return;
    if (IS_DEV_ENV) {
      try {
        if (window.sessionStorage.getItem(DEV_BYPASS_KEY) === "1") {
          setDevBypassed(true);
        }
      } catch {
        // Abaikan error sessionStorage
      }
    }
  }, [mounted]);

  // Sinkronkan status PWA ke server: catat saat dibuka via aplikasi (standalone)
  // dan reset saat dibuka ulang lewat browser biasa (kecuali mode dev bypass / diblokir perangkat lain)
  useEffect(() => {
    if (!mounted || disabled) return;

    let sessionBypassed = false;
    if (IS_DEV_ENV) {
      try {
        sessionBypassed =
          window.sessionStorage.getItem(DEV_BYPASS_KEY) === "1";
      } catch {
        // Abaikan error sessionStorage
      }
    }

    if (!isStandalone && (devBypassed || sessionBypassed || justInstalled)) {
      return;
    }
    if (lastReportedRef.current === isStandalone) return;
    lastReportedRef.current = isStandalone;

    fetch("/api/employee/pwa-status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        isStandalone,
        platform: platformLabel,
      }),
    }).catch(() => {});
  }, [mounted, disabled, isStandalone, devBypassed, justInstalled, platformLabel]);

  if (!mounted || disabled || isStandalone || (IS_DEV_ENV && devBypassed)) {
    return null;
  }

  async function handleInstallClick() {
    setInstalling(true);
    setPromptFeedback(null);
    try {
      const outcome = await triggerInstallPrompt();
      if (outcome === "dismissed") {
        setPromptFeedback(
          "Instalasi dibatalkan. Anda wajib menginstal aplikasi agar dapat melanjutkan absensi."
        );
      } else if (outcome === "unavailable") {
        setPromptFeedback(
          "Gunakan menu browser di bawah untuk menambahkan aplikasi ke layar utama."
        );
      }
    } finally {
      setInstalling(false);
    }
  }

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Fallback tidak tersedia
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function handleDevBypass() {
    if (!IS_DEV_ENV) return;
    try {
      window.sessionStorage.setItem(DEV_BYPASS_KEY, "1");
    } catch {
      // Abaikan
    }
    setDevBypassed(true);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-title"
      className="fixed inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-[75] bg-[#0b2830]/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full rounded-[1.85rem] bg-[#f7fcfd] border border-white shadow-2xl overflow-hidden my-auto">
        {/* Header Gradient Banner */}
        <div className="relative bg-gradient-to-br from-[#006b7f] via-[#008fa6] to-[#20c5d8] text-white px-5 pt-5 pb-6 text-center">
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="absolute top-3.5 right-3.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-[10px] font-bold text-white transition"
          >
            <LogOut className="w-3 h-3" />
            {loggingOut ? "Keluar..." : "Keluar"}
          </button>

          <div className="w-16 h-16 rounded-2xl bg-white p-2 shadow-lg mx-auto flex items-center justify-center">
            <img
              src="/icons/icon-192x192.png"
              alt="Logo Kito Hadir"
              className="w-full h-full object-contain rounded-xl"
            />
          </div>

          <span className="inline-flex items-center gap-1 mt-3 px-3 py-0.5 rounded-full bg-white/15 border border-white/25 text-[10px] font-extrabold uppercase tracking-wider text-cyan-50">
            <Smartphone className="w-3 h-3" />
            Wajib Instal Aplikasi
          </span>

          <h2
            id="pwa-install-title"
            className="text-lg font-extrabold mt-2 leading-snug"
          >
            Pasang Aplikasi Kito Hadir
          </h2>
          <p className="text-[11px] text-cyan-50/90 mt-1 leading-relaxed">
            Agar dapat melakukan absensi GPS &amp; selfie dengan stabil, Anda
            wajib menginstal aplikasi ini ke layar utama HP Anda terlebih dahulu.
          </p>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-xs text-[#0f2a33]">
          {justInstalled ? (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-center space-y-2">
              <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto" />
              <p className="font-extrabold text-emerald-900 text-sm">
                Aplikasi Berhasil Terpasang!
              </p>
              <p className="text-[11px] text-emerald-800 leading-relaxed">
                Silakan tutup browser ini, lalu buka ikon{" "}
                <strong>Kito Hadir</strong> dari{" "}
                <strong>Layar Utama / App Drawer HP</strong> Anda untuk mulai
                absen.
              </p>
            </div>
          ) : isInAppBrowser ? (
            <div className="space-y-3">
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 space-y-1.5 text-amber-900">
                <p className="font-extrabold flex items-center gap-1.5">
                  <ExternalLink className="w-4 h-4 text-amber-600 shrink-0" />
                  Dibuka dari Browser Dalam Aplikasi
                </p>
                <p className="text-[11px] leading-relaxed">
                  Browser bawaan WhatsApp / media sosial tidak dapat menginstal
                  aplikasi. Buka halaman ini di{" "}
                  <strong>Google Chrome (Android)</strong> atau{" "}
                  <strong>Safari (iPhone)</strong>:
                </p>
              </div>

              <ol className="space-y-2 text-[11px] text-[#567079] bg-white border border-[#dceff4] rounded-2xl p-3.5">
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#e6f7fa] text-[#007c92] font-extrabold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    Ketuk ikon menu <strong>titik tiga (⋮)</strong> atau{" "}
                    <strong>ikon browser</strong> di pojok layar, lalu pilih{" "}
                    <strong>Buka di Chrome / Safari</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#e6f7fa] text-[#007c92] font-extrabold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    Atau salin tautan di bawah lalu tempel di Google Chrome /
                    Safari.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={handleCopyUrl}
                className="w-full py-3 px-4 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white font-extrabold flex items-center justify-center gap-2 shadow-md shadow-[#007c92]/25 transition"
              >
                <Copy className="w-4 h-4" />
                {copiedLink ? "Tautan Disalin!" : "Salin Tautan Aplikasi"}
              </button>
            </div>
          ) : canPromptInstall ? (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#eef8fb] border border-[#bfeaf2] p-3.5 text-[11px] text-[#006b7f] leading-relaxed">
                Tekan tombol di bawah untuk langsung memasang{" "}
                <strong>Kito Hadir</strong> ke layar utama HP Anda dalam
                hitungan detik.
              </div>

              {promptFeedback && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-[11px] font-semibold text-rose-700">
                  {promptFeedback}
                </div>
              )}

              <button
                type="button"
                disabled={installing}
                onClick={handleInstallClick}
                className="w-full py-3.5 px-5 rounded-full bg-gradient-to-r from-[#007c92] to-[#00a6bf] hover:opacity-95 active:scale-[0.98] text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-[#007c92]/30 transition disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                {installing
                  ? "Memasang Aplikasi..."
                  : "Install Aplikasi Sekarang"}
              </button>
            </div>
          ) : osType === "ios" ? (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#eef8fb] border border-[#bfeaf2] p-3 text-[11px] font-semibold text-[#006b7f]">
                Panduan Instalasi untuk iPhone / iPad (Safari):
              </div>

              <ol className="space-y-2.5 text-[11px] bg-white border border-[#dceff4] rounded-2xl p-3.5">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#007c92] text-white font-extrabold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span className="leading-relaxed">
                    Pastikan membuka halaman ini melalui browser{" "}
                    <strong>Safari</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#007c92] text-white font-extrabold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span className="leading-relaxed">
                    Ketuk ikon{" "}
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#e6f7fa] text-[#007c92] font-bold">
                      <Share className="w-3 h-3" /> Bagikan / Share
                    </span>{" "}
                    di bagian bawah layar Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#007c92] text-white font-extrabold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span className="leading-relaxed">
                    Gulir lalu pilih{" "}
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#e6f7fa] text-[#007c92] font-bold">
                      <PlusSquare className="w-3 h-3" /> Tambah ke Layar Utama
                    </span>{" "}
                    (Add to Home Screen), kemudian buka aplikasi dari ikon
                    tersebut.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={handleCopyUrl}
                className="w-full py-2.5 px-4 rounded-full bg-white hover:bg-[#e6f7fa] border border-[#bfeaf2] text-[#006b7f] font-bold flex items-center justify-center gap-1.5 transition"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedLink
                  ? "Tautan Disalin!"
                  : "Salin Link (Jika Buka di Browser Lain)"}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#eef8fb] border border-[#bfeaf2] p-3 text-[11px] font-semibold text-[#006b7f]">
                Panduan Instalasi Aplikasi (Google Chrome / Edge):
              </div>

              <ol className="space-y-2.5 text-[11px] bg-white border border-[#dceff4] rounded-2xl p-3.5">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#007c92] text-white font-extrabold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span className="leading-relaxed">
                    Ketuk ikon menu{" "}
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#e6f7fa] text-[#007c92] font-bold">
                      <MoreVertical className="w-3 h-3" /> Titik Tiga
                    </span>{" "}
                    di pojok kanan atas browser Chrome.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#007c92] text-white font-extrabold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span className="leading-relaxed">
                    Pilih <strong>&ldquo;Instal aplikasi&rdquo;</strong> atau{" "}
                    <strong>&ldquo;Tambahkan ke layar utama&rdquo;</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#007c92] text-white font-extrabold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span className="leading-relaxed">
                    Tutup tab browser ini dan buka aplikasi{" "}
                    <strong>Kito Hadir</strong> dari layar utama HP Anda.
                  </span>
                </li>
              </ol>

              <p className="text-[10px] text-[#567079] text-center leading-relaxed">
                Catatan: Di HP asli, instalasi otomatis Chrome membutuhkan akses
                melalui HTTPS.
              </p>
            </div>
          )}

          {IS_DEV_ENV && (
            <div className="pt-2 border-t border-[#e4f2f6] text-center">
              <button
                type="button"
                onClick={handleDevBypass}
                className="text-[11px] font-semibold text-[#567079] hover:text-[#007c92] underline underline-offset-2 transition"
              >
                Lewati sementara (Khusus Mode Development)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
