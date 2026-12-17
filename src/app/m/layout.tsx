"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Camera,
  CalendarDays,
  FileText,
  Home,
  User,
} from "lucide-react";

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
  return tabOrder.findIndex((t, idx) => idx > 0 && path.startsWith(t));
}

export default function MobileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [prevPath, setPrevPath] = useState(pathname);
  const [slideDir, setSlideDir] = useState<"forward" | "backward" | "none">(
    "none"
  );

  if (pathname !== prevPath) {
    const prevIdx = getTabIndex(prevPath);
    const nextIdx = getTabIndex(pathname);
    setPrevPath(pathname);
    if (prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) {
      setSlideDir(nextIdx > prevIdx ? "forward" : "backward");
    } else {
      setSlideDir("none");
    }
  }

  const isActive = (href: string) =>
    href === "/m" ? pathname === "/m" : pathname.startsWith(href);

  const absenActive = isActive("/m/absen");

  const slideClass =
    slideDir === "forward"
      ? "animate-slide-forward"
      : slideDir === "backward"
        ? "animate-slide-backward"
        : "";

  return (
    <div className="min-h-screen bg-slate-200/70 flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen bg-slate-50 shadow-2xl flex flex-col relative pb-28 overflow-x-hidden">
        <main key={pathname} className={`flex-1 ${slideClass}`}>
          {children}
        </main>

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
                fill="#10201a"
              />
            </svg>

            {/* Center Floating Circular Action Button (Absen) */}
            <Link
              href="/m/absen"
              aria-label="Absen"
              title="Absen Masuk / Pulang"
              className={`absolute left-1/2 -translate-x-1/2 -top-6 w-14 h-14 rounded-full flex items-center justify-center bg-gradient-to-br from-emerald-400 via-emerald-600 to-teal-800 text-white shadow-[0_8px_22px_rgba(16,185,129,0.45)] transition-all duration-200 active:scale-95 ${
                absenActive ? "ring-4 ring-emerald-300/50 scale-105" : "hover:scale-105"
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
                          ? "text-emerald-400"
                          : "text-slate-300/80 hover:text-white"
                      }`}
                      strokeWidth={1.9}
                    />
                    <span
                      className={`mt-1 w-1 h-1 rounded-full transition-opacity ${
                        active ? "bg-emerald-400 opacity-100" : "opacity-0"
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
