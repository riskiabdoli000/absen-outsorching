"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  CalendarDays,
  FileText,
  Home,
  LogOut,
  ShieldAlert,
  User,
} from "lucide-react";
import { getClientDevicePayload } from "@/lib/device";
import PwaInstallGate from "@/components/PwaInstallGate";

interface DeviceCheckState {
  isDeviceMismatch: boolean;
  isOwnedByOther: boolean;
  deviceOwnerName: string | null;
  deviceOwnerNik: string | null;
  deviceMismatchNote: string | null;
}

const tabOrder = ["/m", "/m/riwayat", "/m/absen", "/m/izin", "/m/profil"];

const sideItems = [
  { href: "/m", label: "Beranda", icon: Home },
  { href: "/m/riwayat", label: "Riwayat", icon: CalendarDays },
  null, // Spacer untuk tombol tengah Absen
  { href: "/m/izin", label: "Izin", icon: FileText },
  { href: "/m/profil", label: "Profil", icon: User },
] as const;

function getTabIndex(path: string): number {
  if (path === "/m") return 0;
  if (path.startsWith("/m/pengembang")) return 5;
  return tabOrder.findIndex((t, idx) => idx > 0 && path.startsWith(t));
}

export default function MobileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const prevPathRef = useRef(pathname);
  const [slideDir, setSlideDir] = useState<"forward" | "backward" | "none">(
    "none"
  );
  const [deviceCheck, setDeviceCheck] = useState<DeviceCheckState | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const device = await getClientDevicePayload();
        const res = await fetch("/api/employee/device-check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ device }),
        });
        if (!res.ok) return;
        const json = await res.json();
        if (active) {
          setDeviceCheck(json);
        }
      } catch {
        // Abaikan jika offline sementara
      }
    })();
    return () => {
      active = false;
    };
  }, [pathname]);

  async function handleForceLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  useLayoutEffect(() => {
    const prevPath = prevPathRef.current;
    if (pathname !== prevPath) {
      const prevIdx = getTabIndex(prevPath);
      const nextIdx = getTabIndex(pathname);
      prevPathRef.current = pathname;
      if (prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) {
        setSlideDir(nextIdx > prevIdx ? "forward" : "backward");
      } else {
        setSlideDir("none");
      }
    }
  }, [pathname]);

  const isActive = (href: string) => {
    if (href === "/m") return pathname === "/m";
    if (href === "/m/profil") {
      return (
        pathname.startsWith("/m/profil") ||
        pathname.startsWith("/m/pengembang")
      );
    }
    return pathname.startsWith(href);
  };

  const absenActive = isActive("/m/absen");

  const slideClass =
    slideDir === "forward"
      ? "animate-slide-forward"
      : slideDir === "backward"
        ? "animate-slide-backward"
        : "";

  return (
    <div className="min-h-screen bg-[#dff2f7] flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen bg-[#f3fafc] shadow-2xl flex flex-col relative pb-28 overflow-x-hidden">
        {/* Ultra-Soft Ambient Radial Mist Background (Cyan-Teal) */}
        <div
          aria-hidden="true"
          className="fixed inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] overflow-hidden pointer-events-none z-0"
        >
          <div
            className="absolute -top-24 -left-24 w-[380px] h-[380px]"
            style={{
              background:
                "radial-gradient(circle, rgba(6, 182, 212, 0.25) 0%, rgba(6, 182, 212, 0.07) 45%, transparent 72%)",
            }}
          />
          <div
            className="absolute top-12 -right-28 w-[400px] h-[400px]"
            style={{
              background:
                "radial-gradient(circle, rgba(34, 211, 238, 0.24) 0%, rgba(0, 156, 179, 0.07) 45%, transparent 72%)",
            }}
          />
          <div
            className="absolute top-[38%] -left-24 w-[360px] h-[360px]"
            style={{
              background:
                "radial-gradient(circle, rgba(56, 189, 248, 0.18) 0%, rgba(165, 243, 252, 0.1) 45%, transparent 72%)",
            }}
          />
          <div
            className="absolute bottom-8 -right-20 w-[380px] h-[380px]"
            style={{
              background:
                "radial-gradient(circle, rgba(0, 156, 179, 0.24) 0%, rgba(34, 211, 238, 0.08) 45%, transparent 72%)",
            }}
          />
        </div>

        <main key={pathname} className={`relative z-10 flex-1 ${slideClass}`}>
          {deviceCheck?.isDeviceMismatch && !deviceCheck.isOwnedByOther && (
            <div className="px-4 pt-3">
              <div className="rounded-2xl bg-amber-50/90 backdrop-blur-md border border-amber-200 px-3.5 py-2.5 flex items-start gap-2.5 text-[11px] text-amber-900 shadow-xs">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <span className="font-extrabold">Perangkat Berbeda:</span>{" "}
                  Anda menggunakan perangkat yang berbeda dari HP terdaftar.
                  Anda tetap dapat absen dan aktivitas ini tercatat di Admin.
                </p>
              </div>
            </div>
          )}
          {children}
        </main>

        {/* Blocking Modal Wajib Install Aplikasi PWA (khusus user non-standalone) */}
        <PwaInstallGate disabled={Boolean(deviceCheck?.isOwnedByOther)} />

        {/* Blocking Banner Wajib Logout jika memakai HP Karyawan Lain */}
        {deviceCheck?.isOwnedByOther && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="device-owner-warning-title"
            className="fixed inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-[80] bg-[#0b2830]/75 backdrop-blur-sm flex items-center justify-center p-5"
          >
            <div className="w-full rounded-[1.75rem] bg-[#fffafa] border-2 border-rose-200 shadow-2xl p-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-rose-100 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
                <ShieldAlert className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
                  Akses Absensi Dibatasi
                </span>
                <h2
                  id="device-owner-warning-title"
                  className="text-lg font-extrabold text-slate-900 leading-snug"
                >
                  Terdeteksi Memakai Perangkat Orang Lain
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Perangkat ini sudah terdaftar dan terkunci atas nama{" "}
                  <span className="font-extrabold text-rose-700">
                    {deviceCheck.deviceOwnerName || "karyawan lain"}
                  </span>
                  {deviceCheck.deviceOwnerNik ? (
                    <span className="font-mono font-semibold text-slate-700">
                      {" "}
                      ({deviceCheck.deviceOwnerNik})
                    </span>
                  ) : null}
                  . Anda tidak dapat melakukan absensi di HP milik rekan kerja
                  dan wajib keluar dari akun ini.
                </p>
              </div>

              <button
                type="button"
                disabled={loggingOut}
                onClick={handleForceLogout}
                className="w-full py-3.5 px-5 rounded-full bg-rose-600 hover:bg-rose-700 active:scale-[0.98] text-white text-sm font-extrabold shadow-lg shadow-rose-600/25 flex items-center justify-center gap-2 transition disabled:opacity-60"
              >
                <LogOut className="w-4 h-4" />
                {loggingOut ? "Sedang Keluar..." : "Keluar Sekarang"}
              </button>
            </div>
          </div>
        )}

        {/* Floating Notched Bottom Navigation Bar */}
        <nav
          aria-label="Navigasi Mobile"
          suppressHydrationWarning
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] px-3 pb-3 pt-4 z-40 pointer-events-none"
        >
          <div className="relative w-full h-[68px] pointer-events-auto">
            {/* Dark Forest Curved Bar with Center Concave Notch */}
            <svg
              viewBox="0 0 400 68"
              preserveAspectRatio="none"
              className="w-full h-full drop-shadow-[0_10px_25px_rgba(15,23,42,0.22)]"
              aria-hidden="true"
            >
              <path
                d="M0,24 Q0,0 24,0 L134,0 C156,0 162,40 200,40 C238,40 244,0 266,0 L376,0 Q400,0 400,24 L400,44 Q400,68 376,68 L24,68 Q0,68 0,44 Z"
                fill="#0b2830"
              />
            </svg>

            {/* Center Floating Circular Action Button (Absen) */}
            <Link
              href="/m/absen"
              aria-label="Absen"
              title="Absen Masuk / Pulang"
              className={`absolute left-1/2 -translate-x-1/2 -top-6 w-14 h-14 rounded-full flex items-center justify-center bg-gradient-to-br from-[#2ad1e3] via-[#009cb3] to-[#006b7d] text-white shadow-[0_8px_22px_rgba(0,156,179,0.45)] transition-all duration-200 active:scale-95 ${
                absenActive ? "ring-4 ring-cyan-300/60 scale-105" : "hover:scale-105"
              }`}
            >
              <Camera className="w-6 h-6" strokeWidth={2} />
            </Link>

            {/* Navigation Icons Grid */}
            <div className="absolute inset-0 grid grid-cols-5 items-center px-2">
              {sideItems.map((item, idx) => {
                if (!item) {
                  return <div key={`spacer-${idx}`} aria-hidden="true" />;
                }
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-label={item.label}
                    title={item.label}
                    className="flex flex-col items-center justify-center h-full transition"
                  >
                    <Icon
                      className={`w-6 h-6 transition-colors ${
                        active
                          ? "text-[#22d3ee]"
                          : "text-slate-300/80 hover:text-white"
                      }`}
                      strokeWidth={1.9}
                    />
                    <span
                      className={`mt-1 w-1 h-1 rounded-full transition-opacity ${
                        active ? "bg-[#22d3ee] opacity-100" : "opacity-0"
                      }`}
                    />
                  </Link>
                );
              })}
            </div>
          </div>
        </nav>
      </div>
    </div>
  );
}
