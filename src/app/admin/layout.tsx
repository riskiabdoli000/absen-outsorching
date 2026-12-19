"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BarChart3,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import LogoutConfirmModal from "@/components/LogoutConfirmModal";

const menuItems = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/absensi", label: "Monitoring Absensi", icon: ClipboardCheck },
  { href: "/admin/karyawan", label: "Data Karyawan", icon: Users },
  { href: "/admin/lokasi", label: "Lokasi & Radius", icon: MapPin },
  { href: "/admin/shift", label: "Jabatan & Shift", icon: CalendarClock },
  { href: "/admin/izin", label: "Approval Izin", icon: FileCheck2 },
  { href: "/admin/laporan", label: "Laporan Bulanan", icon: BarChart3 },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [wibClock, setWibClock] = useState("");
  const [wibDate, setWibDate] = useState("");

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setWibClock(
        now.toLocaleTimeString("id-ID", {
          timeZone: "Asia/Jakarta",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
      setWibDate(
        now.toLocaleDateString("id-ID", {
          timeZone: "Asia/Jakarta",
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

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

  const activeItem =
    menuItems.find((item) =>
      item.href === "/admin"
        ? pathname === "/admin"
        : pathname.startsWith(item.href)
    ) ?? menuItems[0];

  return (
    <div className="min-h-screen bg-[#e9f7fa] text-[#0f2a33] flex relative overflow-x-clip">
      {/* Ultra-Soft Cyan-Teal Ambient Radial Mists (matching /m/* theme) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none overflow-hidden z-0"
      >
        <div
          className="absolute -top-36 left-48 w-[540px] h-[540px]"
          style={{
            background:
              "radial-gradient(circle, rgba(6, 182, 212, 0.18) 0%, rgba(6, 182, 212, 0.05) 45%, transparent 72%)",
          }}
        />
        <div
          className="absolute top-1/4 -right-32 w-[560px] h-[560px]"
          style={{
            background:
              "radial-gradient(circle, rgba(34, 211, 238, 0.18) 0%, rgba(0, 156, 179, 0.05) 48%, transparent 74%)",
          }}
        />
        <div
          className="absolute -bottom-36 left-1/3 w-[520px] h-[520px]"
          style={{
            background:
              "radial-gradient(circle, rgba(0, 156, 179, 0.15) 0%, rgba(165, 243, 252, 0.06) 45%, transparent 72%)",
          }}
        />
      </div>

      {/* Backdrop Mobile Drawer */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-[#0b2830]/55 backdrop-blur-xs z-40 lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar Desktop & Mobile Drawer */}
      <aside
        className={`fixed lg:sticky top-0 inset-y-0 left-0 z-50 h-screen shrink-0 bg-gradient-to-b from-[#0b2830] via-[#0d333d] to-[#082027] text-slate-100 flex flex-col border-r border-white/10 shadow-[8px_0_32px_rgba(8,40,48,0.18)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          collapsed ? "lg:w-[86px]" : "lg:w-72"
        } w-72 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Subtle top cyan glow inside sidebar */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -left-16 w-56 h-56 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(32, 197, 216, 0.2) 0%, transparent 70%)",
          }}
        />

        {/* Brand Header */}
        <div
          className={`relative p-4 border-b border-white/10 flex items-center ${
            collapsed ? "lg:justify-center" : "justify-between"
          }`}
        >
          <Link
            href="/admin"
            className={`flex items-center gap-3 min-w-0 ${
              collapsed ? "lg:justify-center" : ""
            }`}
          >
            <div className="w-10 h-10 rounded-2xl bg-white/95 p-1.5 flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.22)] ring-2 ring-[#20c5d8]/30 shrink-0">
              <img
                src="/assets/logo-bpom.png"
                alt="Logo BPOM"
                className="w-full h-full object-contain"
              />
            </div>
            <div
              className={`min-w-0 transition-opacity duration-200 ${
                collapsed ? "lg:hidden" : "block"
              }`}
            >
              <p className="text-sm font-extrabold tracking-tight text-white truncate">
                Absensi BBPOM
              </p>
              <p className="text-[11px] font-medium text-[#7dd3e1] truncate">
                PT Dapensi Trio Usaha
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu"
            className="lg:hidden p-1.5 rounded-xl text-cyan-200/70 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Desktop Collapse Button */}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            className="hidden lg:flex items-center justify-center w-7 h-7 rounded-full bg-[#133d49] hover:bg-[#009cb3] text-cyan-100 border border-white/15 shadow-md transition-all duration-200 absolute -right-3.5 top-6 z-20"
          >
            {collapsed ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronLeft className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Navigasi Admin"
          className="relative flex-1 px-3 py-4 space-y-1.5 overflow-y-auto"
        >
          <p
            className={`px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#7dd3e1]/65 ${
              collapsed ? "lg:hidden" : "block"
            }`}
          >
            Navigasi Utama
          </p>

          {menuItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                onClick={() => setSidebarOpen(false)}
                className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-semibold transition-all duration-200 ${
                  collapsed ? "lg:justify-center lg:px-0" : ""
                } ${
                  active
                    ? "bg-gradient-to-r from-[#006b7f] via-[#009cb3] to-[#1abbd0] text-white shadow-[0_10px_24px_rgba(0,156,179,0.34)]"
                    : "text-[#b6d7de] hover:bg-white/[0.08] hover:text-white hover:translate-x-0.5"
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-white/[0.06] text-[#7dd3e1] group-hover:bg-white/[0.12] group-hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>

                <span
                  className={`flex-1 truncate ${
                    collapsed ? "lg:hidden" : "block"
                  }`}
                >
                  {item.label}
                </span>

                {active && !collapsed && (
                  <span className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_#fff]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Info & Logout */}
        <div className="relative p-3 border-t border-white/10 space-y-2.5">
          {!collapsed && (
            <div className="hidden lg:flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-white/[0.06] border border-white/10">
              <div className="w-8 h-8 rounded-xl bg-[#009cb3]/25 border border-[#20c5d8]/30 flex items-center justify-center text-[#67e8f9] shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  Mode Admin Aktif
                </p>
                <p className="text-[10px] text-[#8bc9d4] truncate">
                  BBPOM di Palembang
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            title={collapsed ? "Keluar" : undefined}
            onClick={() => setShowLogoutModal(true)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-semibold text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/20 hover:text-white transition-all duration-200 ${
              collapsed ? "lg:justify-center lg:px-0" : ""
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className={collapsed ? "lg:hidden" : "block"}>
              Keluar Akun
            </span>
          </button>
        </div>
      </aside>

      <LogoutConfirmModal
        open={showLogoutModal}
        loading={loggingOut}
        onCancel={() => setShowLogoutModal(false)}
        onConfirm={handleLogout}
      />

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        <header className="bg-white/65 backdrop-blur-xl border-b border-white/85 shadow-[0_4px_24px_rgba(8,76,92,0.05)] px-4 lg:px-8 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 rounded-xl bg-white/80 border border-[#bfeaf2] text-[#006b7f] hover:bg-[#e6f7fa] transition"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-extrabold text-[#0f2a33] truncate">
                  {activeItem.label}
                </h2>
                <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#e6f7fa] text-[#007c92] border border-[#bfeaf2]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#009cb3] animate-pulse" />
                  Live
                </span>
              </div>
              <p className="text-[11px] text-[#567079] truncate hidden sm:block">
                Panel Monitoring Outsourcing &bull; BBPOM Palembang
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/80 border border-white shadow-xs">
              <Clock className="w-3.5 h-3.5 text-[#008fa6]" />
              <span className="text-[11px] font-medium text-[#567079]">
                {wibDate || "-"}
              </span>
              <span className="text-xs font-extrabold font-mono text-[#007c92]">
                {wibClock || "--:--:--"} WIB
              </span>
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-gradient-to-r from-[#006b7f] to-[#009cb3] text-white px-3.5 py-1.5 rounded-full shadow-sm shadow-[#007c92]/20">
              Administrator
            </span>
          </div>
        </header>

        <main
          key={pathname}
          className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto animate-admin-up"
        >
          {children}
        </main>
      </div>
    </div>
  );
}