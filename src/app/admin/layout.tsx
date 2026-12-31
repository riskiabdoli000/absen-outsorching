"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Building2,
  CalendarClock,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Database,
  FileCheck2,
  History,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import LogoutConfirmModal from "@/components/LogoutConfirmModal";

const masterMenuItems = [
  { href: "/admin/karyawan", label: "Data Karyawan", icon: Users },
  { href: "/admin/eksekutif", label: "Akun Eksekutif", icon: UserCheck },
  { href: "/admin/lokasi", label: "Lokasi & Radius", icon: MapPin },
  { href: "/admin/shift", label: "Jabatan & Shift", icon: CalendarClock },
  { href: "/admin/tampilan", label: "Gambar Login", icon: ImageIcon },
];

const topMenuItemsBeforeMaster = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/absensi", label: "Monitoring Absensi", icon: ClipboardCheck },
  { href: "/admin/logbook", label: "Logbook Harian", icon: ClipboardList },
];

const topMenuItemsAfterMaster = [
  { href: "/admin/izin", label: "Approval Izin", icon: FileCheck2 },
  { href: "/admin/aktivitas", label: "Log Aktivitas", icon: History },
  { href: "/admin/laporan", label: "Laporan Bulanan", icon: BarChart3 },
  { href: "/admin/pengaturan", label: "Pengaturan", icon: Settings },
];

const allMenuItems = [
  ...topMenuItemsBeforeMaster,
  ...masterMenuItems,
  ...topMenuItemsAfterMaster,
];

interface AdminHeaderInfo {
  nik: string;
  name: string;
  email: string | null;
  phone: string | null;
  companyName: string | null;
  role: string;
}

function getInitials(name: string | undefined | null): string {
  const cleaned = (name || "Administrator").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const isMasterRouteActive = masterMenuItems.some((item) =>
    pathname.startsWith(item.href)
  );
  const [masterOpen, setMasterOpen] = useState(isMasterRouteActive);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [wibClock, setWibClock] = useState("");
  const [wibDate, setWibDate] = useState("");
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [adminInfo, setAdminInfo] = useState<AdminHeaderInfo | null>(null);
  const adminMenuRef = useRef<HTMLDivElement>(null);
  const isEksekutif = adminInfo?.role === "EKSEKUTIF";
  const visibleBeforeMasterMenuItems = isEksekutif
    ? [
        ...topMenuItemsBeforeMaster,
        { href: "/admin/karyawan", label: "Data Karyawan", icon: Users },
      ]
    : topMenuItemsBeforeMaster;
  const visibleAfterMasterMenuItems = isEksekutif
    ? topMenuItemsAfterMaster.filter((item) => item.href !== "/admin/laporan")
    : topMenuItemsAfterMaster;

  useEffect(() => {
    if (isMasterRouteActive) {
      setMasterOpen(true);
    }
  }, [isMasterRouteActive]);

  useEffect(() => {
    fetch("/api/admin/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.user) setAdminInfo(json.user);
      })
      .catch(() => {});
  }, [pathname]);

  useEffect(() => {
    if (!adminMenuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (
        adminMenuRef.current &&
        !adminMenuRef.current.contains(e.target as Node)
      ) {
        setAdminMenuOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setAdminMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [adminMenuOpen]);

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
    allMenuItems.find((item) =>
      item.href === "/admin"
        ? pathname === "/admin"
        : pathname.startsWith(item.href)
    ) ?? allMenuItems[0];

  const renderSidebarLink = (
    item: { href: string; label: string; icon: typeof LayoutDashboard },
    nested = false
  ) => {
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
        className={`group relative flex items-center gap-3 px-3 rounded-2xl font-semibold transition-all duration-200 ${
          nested ? "py-2 text-[13px]" : "py-2.5 text-sm"
        } ${collapsed ? "lg:justify-center lg:px-0" : ""} ${
          active
            ? "bg-[#008fa6] text-white shadow-sm"
            : "text-[#b6d7de] hover:bg-white/[0.08] hover:text-white hover:translate-x-0.5"
        }`}
      >
        <span
          className={`${nested ? "w-7 h-7 rounded-lg" : "w-8 h-8 rounded-xl"} flex items-center justify-center shrink-0 transition-colors ${
            active
              ? "bg-white/20 text-white"
              : "bg-white/[0.06] text-[#7dd3e1] group-hover:bg-white/[0.12] group-hover:text-white"
          }`}
        >
          <Icon className={nested ? "w-3.5 h-3.5" : "w-4 h-4"} />
        </span>

        <span
          className={`flex-1 truncate ${collapsed ? "lg:hidden" : "block"}`}
        >
          {item.label}
        </span>

        {active && !collapsed && (
          <span className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_#fff]" />
        )}
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-[#eef7fa] text-[#0f2a33] flex relative overflow-x-clip">
      {/* Backdrop Mobile Drawer */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-[#0b2830]/55 z-40 lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar Desktop & Mobile Drawer */}
      <aside
        className={`fixed lg:sticky top-0 inset-y-0 left-0 z-50 h-screen shrink-0 bg-[#0b2830] text-slate-100 flex flex-col border-r border-[#143d48] shadow-lg transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          collapsed ? "lg:w-[86px]" : "lg:w-72"
        } w-72 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >

        {/* Brand Header */}
        <div
          className={`relative border-b border-white/10 flex items-center justify-center shrink-0 ${
            collapsed ? "lg:h-16 lg:px-2 py-3.5 px-4" : "py-4 px-4"
          }`}
        >
          <Link
            href="/admin"
            className="w-full flex flex-col items-center text-center gap-2 min-w-0"
          >
            <div
              className={`rounded-2xl bg-white flex items-center justify-center shadow-sm ring-2 ring-[#20c5d8]/35 shrink-0 overflow-hidden transition-all duration-200 ${
                collapsed
                  ? "w-24 h-14 px-2 py-1 lg:w-11 lg:h-11 lg:p-1"
                  : "w-24 h-14 px-2 py-1"
              }`}
            >
              <img
                src="/assets/logo-kitohadir.jpeg"
                alt="Logo Kito Hadir"
                className="w-full h-full object-contain"
              />
            </div>
            <div
              className={`min-w-0 w-full transition-opacity duration-200 ${
                collapsed ? "lg:hidden" : "block"
              }`}
            >
              <p className="text-sm font-extrabold tracking-wide text-white leading-tight truncate">
                KITO HADIR
              </p>
              <p className="text-[11px] font-medium text-[#7dd3e1] mt-0.5 truncate">
                Balai Besar POM di Palembang
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu"
            className="lg:hidden absolute top-3 right-3 p-1.5 rounded-xl text-cyan-200/70 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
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

          {visibleBeforeMasterMenuItems.map((item) => renderSidebarLink(item))}

          {/* Dropdown Data Master (Khusus Admin) */}
          {!isEksekutif && (
            <div className="space-y-1">
              <button
                type="button"
                title={collapsed ? "Data Master" : undefined}
                aria-expanded={masterOpen}
                onClick={() => {
                  if (collapsed) {
                    setCollapsed(false);
                    setMasterOpen(true);
                  } else {
                    setMasterOpen((prev) => !prev);
                  }
                }}
                className={`w-full group relative flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-semibold transition-all duration-200 ${
                  collapsed ? "lg:justify-center lg:px-0" : ""
                } ${
                  isMasterRouteActive
                    ? "bg-white/[0.11] text-white border border-white/10"
                    : "text-[#b6d7de] hover:bg-white/[0.08] hover:text-white"
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    isMasterRouteActive
                      ? "bg-[#008fa6] text-white"
                      : "bg-white/[0.06] text-[#7dd3e1] group-hover:bg-white/[0.12] group-hover:text-white"
                  }`}
                >
                  <Database className="w-4 h-4" />
                </span>

                <span
                  className={`flex-1 text-left truncate ${
                    collapsed ? "lg:hidden" : "block"
                  }`}
                >
                  Data Master
                </span>

                <ChevronDown
                  className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                    collapsed ? "lg:hidden" : "block"
                  } ${masterOpen ? "rotate-180 text-[#7dd3e1]" : "text-[#7dd3e1]/70"}`}
                />
              </button>

              {masterOpen && (
                <div
                  className={`ml-4 pl-2.5 border-l border-white/15 space-y-1 ${
                    collapsed ? "lg:hidden" : "block"
                  }`}
                >
                  {masterMenuItems.map((item) => renderSidebarLink(item, true))}
                </div>
              )}
            </div>
          )}

          {visibleAfterMasterMenuItems.map((item) => renderSidebarLink(item))}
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
                  {isEksekutif ? "Mode Eksekutif (Pantau)" : "Mode Admin Aktif"}
                </p>
                <p className="text-[10px] text-[#8bc9d4] truncate">
                  BBPOM di Palembang
                </p>
              </div>
            </div>
          )}

          {/* <button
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
          </button> */}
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
        <header className="bg-white border-b border-[#d4ecf2] shadow-2xs px-4 lg:px-8 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 rounded-xl bg-[#f4fafc] border border-[#bfeaf2] text-[#006b7f] hover:bg-[#e6f7fa] transition"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
              aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
              className="hidden lg:inline-flex items-center justify-center p-2 rounded-xl bg-[#f4fafc] border border-[#bfeaf2] text-[#006b7f] hover:bg-[#e6f7fa] active:scale-95 transition"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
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
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#f4fafc] border border-[#d4ecf2]">
              <Clock className="w-3.5 h-3.5 text-[#008fa6]" />
              <span className="text-[11px] font-medium text-[#567079]">
                {wibDate || "-"}
              </span>
              <span className="text-xs font-extrabold font-mono text-[#007c92]">
                {wibClock || "--:--:--"} WIB
              </span>
            </div>

            <div className="relative" ref={adminMenuRef}>
              <button
                type="button"
                onClick={() => setAdminMenuOpen((prev) => !prev)}
                aria-expanded={adminMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-2xl hover:bg-[#f4fafc] transition text-left"
              >
                <span className="w-9 h-9 rounded-xl bg-[#007c92] text-white flex items-center justify-center text-xs font-extrabold tracking-wide shrink-0">
                  {getInitials(adminInfo?.name)}
                </span>
                <div className="hidden sm:block min-w-0">
                  <p className="text-xs font-extrabold text-[#0f2a33] leading-tight max-w-[150px] truncate">
                    {adminInfo?.name ||
                      (isEksekutif ? "Eksekutif" : "Administrator")}
                  </p>
                  <p className="text-[11px] font-medium text-[#567079] leading-tight mt-0.5">
                    {isEksekutif ? "Eksekutif" : "Administrator"}
                  </p>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#567079] shrink-0 transition-transform duration-200 ${
                    adminMenuOpen ? "rotate-180 text-[#007c92]" : ""
                  }`}
                />
              </button>

              {adminMenuOpen && (
                <div
                  role="menu"
                  className="animate-admin-up absolute right-0 mt-2.5 w-72 rounded-2xl bg-white border border-[#d4ecf2] shadow-xl overflow-hidden z-50"
                >
                  {/* Detail Admin */}
                  <div className="p-4 bg-[#f4fafc] border-b border-[#e4f2f6] space-y-2.5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#007c92] text-white flex items-center justify-center font-extrabold text-sm shrink-0">
                        {getInitials(adminInfo?.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-extrabold text-[#0f2a33] truncate">
                          {adminInfo?.name ||
                            (isEksekutif ? "Eksekutif" : "Administrator")}
                        </p>
                        <p className="text-[11px] font-mono text-[#007c92] truncate">
                          ID: {adminInfo?.nik || "-"}
                        </p>
                      </div>
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2] shrink-0">
                        {adminInfo?.role || "ADMIN"}
                      </span>
                    </div>

                    <div className="space-y-1 text-[11px] text-[#567079] pt-1">
                      <p className="flex items-center gap-2 truncate">
                        <Mail className="w-3.5 h-3.5 text-[#008fa6] shrink-0" />
                        <span className="truncate">
                          {adminInfo?.email || "Belum ada email"}
                        </span>
                      </p>
                      <p className="flex items-center gap-2 truncate">
                        <Building2 className="w-3.5 h-3.5 text-[#008fa6] shrink-0" />
                        <span className="truncate">
                          {adminInfo?.companyName ||
                            (isEksekutif
                              ? "BBPOM di Palembang"
                              : "PT Dapensi Trio Usaha")}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Aksi Cepat */}
                  <div className="p-2 space-y-1">
                    <Link
                      href="/admin/pengaturan"
                      role="menuitem"
                      onClick={() => setAdminMenuOpen(false)}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-[#0f2a33] hover:bg-[#e6f7fa] hover:text-[#006b7f] transition"
                    >
                      <span className="w-7 h-7 rounded-lg bg-[#e6f7fa] text-[#007c92] flex items-center justify-center shrink-0">
                        <KeyRound className="w-3.5 h-3.5" />
                      </span>
                      <span>Ubah Kata Sandi &amp; Pengaturan</span>
                    </Link>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAdminMenuOpen(false);
                        setShowLogoutModal(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-rose-700 hover:bg-rose-50 transition"
                    >
                      <span className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                        <LogOut className="w-3.5 h-3.5" />
                      </span>
                      <span>Keluar dari Akun</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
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