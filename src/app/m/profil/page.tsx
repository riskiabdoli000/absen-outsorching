"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Building2,
  ChevronDown,
  ChevronRight,
  Clock,
  Code2,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  ShieldCheck,
  Smartphone,
  User,
} from "lucide-react";
import { getAvatarImage } from "@/lib/avatar";
import { formatWfhDaysLabel, parseWfhDays } from "@/lib/wfh";
import LogoutConfirmModal from "@/components/LogoutConfirmModal";

interface UserProfile {
  nik: string;
  name: string;
  gender: "LAKI_LAKI" | "PEREMPUAN" | null;
  email: string | null;
  companyName: string | null;
  hasBoundDevice?: boolean;
  boundDeviceName?: string | null;
  position: {
    name: string;
    wfhDays?: string | null;
    offDays?: string | null;
  } | null;
  site: {
    name: string;
    clientName: string;
    address: string;
    radiusMeters: number;
  } | null;
  shift: {
    name: string;
    startTime: string;
    endTime: string;
    lateToleranceMinutes: number;
  } | null;
}

export default function MobileProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [savingPw, setSavingPw] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((json) => {
        if (json.user) setUser(json.user);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPw(true);
    setPwMsg(null);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPwMsg({ ok: false, text: json.error || "Gagal ubah sandi." });
      } else {
        setPwMsg({ ok: true, text: json.message });
        setCurrentPassword("");
        setNewPassword("");
      }
    } finally {
      setSavingPw(false);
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

  if (loading) {
    return (
      <div className="px-4 pt-5 space-y-4 animate-pulse">
        <div className="h-36 rounded-[1.75rem] bg-teal-700/20" />
        <div className="h-44 rounded-2xl bg-slate-200" />
        <div className="h-36 rounded-2xl bg-slate-200" />
      </div>
    );
  }

  const avatarSrc = getAvatarImage(user?.position?.name, user?.gender);

  const identityItems = [
    {
      icon: Briefcase,
      label: "Jabatan",
      value: user?.position?.name || "-",
    },
    {
      icon: Building2,
      label: "Perusahaan",
      value: user?.companyName || "-",
    },
    {
      icon: User,
      label: "Jenis Kelamin",
      value:
        user?.gender === "LAKI_LAKI"
          ? "Laki - Laki"
          : user?.gender === "PEREMPUAN"
            ? "Perempuan"
            : "-",
    },
    {
      icon: Mail,
      label: "Email",
      value: user?.email || "-",
    },
    {
      icon: Smartphone,
      label: "Perangkat Terdaftar",
      value: user?.hasBoundDevice
        ? user.boundDeviceName || "Terkunci (1 Perangkat)"
        : "Belum Terikat",
    },
  ];

  return (
    <div className="px-4 pt-5 pb-4 space-y-4">
      {/* Hero Header Profil Serasi dengan Desain Cyan-Teal Glass */}
      <div className="relative rounded-[1.75rem] bg-gradient-to-br from-[#006b7f]/95 via-[#009cb3]/92 to-[#20c5d8]/92 backdrop-blur-xl border border-white/30 text-white p-5 overflow-hidden shadow-[0_16px_40px_rgba(0,118,138,0.24)]">
        <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-[#67e8f9]/25 blur-2xl pointer-events-none" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none" />

        <div className="relative z-10 flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-white border-2 border-white/50 shadow-lg overflow-hidden shrink-0">
            <img
              src={avatarSrc}
              alt={user?.position?.name || "Avatar"}
              className="w-full h-full object-cover object-top"
            />
          </div>

          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-white/15 backdrop-blur-xs px-2.5 py-0.5 rounded-full text-cyan-50">
              <ShieldCheck className="w-3 h-3" />
              {user?.position?.name || "Outsourcing"}
            </span>
            <h1 className="text-base font-extrabold leading-snug mt-1 truncate">
              {user?.name}
            </h1>
            <p className="text-xs text-cyan-50/85 font-mono mt-0.5">
              NIK: {user?.nik}
            </p>
          </div>
        </div>
      </div>

      {/* Identitas Karyawan */}
      <div className="glass-card rounded-3xl p-4 space-y-3">
        <h2 className="text-xs font-bold text-[#567079] uppercase tracking-wider">
          Informasi Karyawan
        </h2>

        <div className="divide-y divide-white/60">
          {identityItems.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
              >
                <span className="text-[#567079] flex items-center gap-2 shrink-0">
                  <span className="w-7 h-7 rounded-lg bg-white/75 border border-white text-[#007c92] flex items-center justify-center shadow-2xs">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  {item.label}
                </span>
                <span className="font-semibold text-[#0f2a33] text-right truncate">
                  {item.value}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Penempatan & Jadwal Shift */}
      <div className="glass-card rounded-3xl p-4 space-y-3 text-xs">
        <h2 className="font-bold text-[#0f2a33] flex items-center gap-1.5 text-sm">
          <MapPin className="w-4 h-4 text-[#008fa6]" />
          Penempatan &amp; Shift Kerja
        </h2>

        <div className="glass-tile rounded-2xl p-3.5 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold text-[#0f2a33] text-sm">
              {user?.site?.name || "-"}
            </p>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/85 text-[#007c92] border border-cyan-200/70">
              Radius {user?.site?.radiusMeters ?? 150} m
            </span>
          </div>
          <p className="text-[#567079] leading-relaxed">
            {user?.site?.address || "-"}
          </p>
        </div>

        {(() => {
          const isSecurity = (user?.position?.name || "")
            .toLowerCase()
            .includes("security");

          if (isSecurity) {
            return (
              <div className="rounded-2xl bg-cyan-50/75 backdrop-blur-md border border-cyan-200/60 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-[#0f2a33] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#007c92]" />
                      Rolling Shift Security
                    </p>
                    <p className="text-[11px] text-[#007c92] mt-0.5">
                      Toleransi terlambat 30 menit (pilih shift saat absen)
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono font-bold text-[#0f2a33]">
                  <div className="bg-white/85 px-2.5 py-1.5 rounded-xl border border-white text-center">
                    Pagi: 08:00 - 20:00
                  </div>
                  <div className="bg-white/85 px-2.5 py-1.5 rounded-xl border border-white text-center">
                    Malam: 20:00 - 08:00
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div className="rounded-2xl bg-cyan-50/75 backdrop-blur-md border border-cyan-200/60 p-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="font-bold text-[#0f2a33] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#007c92]" />
                  {user?.shift?.name || "Shift Belum Diatur"}
                </p>
                {user?.shift && (
                  <p className="text-[11px] text-[#007c92] mt-0.5">
                    Toleransi terlambat {user.shift.lateToleranceMinutes} menit
                  </p>
                )}
              </div>
              {user?.shift && (
                <span className="font-mono font-extrabold text-[#0f2a33] text-sm bg-white/85 px-2.5 py-1 rounded-xl border border-white shrink-0">
                  {user.shift.startTime} - {user.shift.endTime}
                </span>
              )}
            </div>
          );
        })()}

        {parseWfhDays(user?.position?.wfhDays).length > 0 && (
          <div className="rounded-2xl bg-[#e6f7fa]/85 border border-[#bfeaf2] p-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="font-bold text-[#0f2a33]">Jadwal WFH Jabatan</p>
              <p className="text-[11px] text-[#007c92] mt-0.5">
                Bisa memilih absen WFH di luar radius kantor
              </p>
            </div>
            <span className="text-[11px] font-extrabold text-[#006b7f] bg-white px-2.5 py-1 rounded-xl border border-[#bfeaf2] shrink-0">
              {formatWfhDaysLabel(user?.position?.wfhDays)}
            </span>
          </div>
        )}

        {parseWfhDays(user?.position?.offDays).length > 0 && (
          <div className="rounded-2xl bg-rose-50/85 border border-rose-200/80 p-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="font-bold text-[#0f2a33]">Hari Libur Rutin</p>
              <p className="text-[11px] text-rose-700 mt-0.5">
                Otomatis libur &amp; tidak perlu melakukan absensi
              </p>
            </div>
            <span className="text-[11px] font-extrabold text-rose-700 bg-white px-2.5 py-1 rounded-xl border border-rose-200 shrink-0">
              {formatWfhDaysLabel(user?.position?.offDays)}
            </span>
          </div>
        )}
      </div>

      {/* Ganti Kata Sandi (Dropdown / Accordion) */}
      <div className="glass-card rounded-3xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowPasswordForm((prev) => !prev)}
          aria-expanded={showPasswordForm}
          className="w-full p-4 flex items-center justify-between text-left hover:bg-white/50 transition"
        >
          <span className="text-xs font-bold text-[#0f2a33] flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#e6f7fa] text-[#007c92] flex items-center justify-center">
              <KeyRound className="w-3.5 h-3.5" />
            </span>
            Ganti Kata Sandi
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-300 ${
              showPasswordForm ? "rotate-180 text-[#008fa6]" : ""
            }`}
          />
        </button>

        <div
          className={`grid transition-all duration-300 ease-out ${
            showPasswordForm
              ? "grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="overflow-hidden">
            <form
              onSubmit={handleChangePassword}
              className="px-4 pb-4 pt-2 space-y-3 border-t border-slate-100"
            >
              {pwMsg && (
                <div
                  className={`rounded-xl p-2.5 text-xs font-medium ${
                    pwMsg.ok
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-rose-50 text-rose-700 border border-rose-200"
                  }`}
                >
                  {pwMsg.text}
                </div>
              )}

              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Kata sandi lama"
                required
                tabIndex={showPasswordForm ? 0 : -1}
                className="w-full rounded-xl border border-white/80 bg-white/60 px-3.5 py-2.5 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/20 focus:border-[#008fa6] focus:bg-white transition"
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Kata sandi baru (min. 6 karakter)"
                required
                minLength={6}
                tabIndex={showPasswordForm ? 0 : -1}
                className="w-full rounded-xl border border-white/80 bg-white/60 px-3.5 py-2.5 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/20 focus:border-[#008fa6] focus:bg-white transition"
              />
              <button
                type="submit"
                disabled={savingPw}
                tabIndex={showPasswordForm ? 0 : -1}
                className="w-full py-3 rounded-full bg-[#0a5e70] hover:bg-[#074857] text-white text-xs font-bold shadow-md shadow-[#0a5e70]/20 transition disabled:opacity-60"
              >
                {savingPw ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Tim Pengembang */}
      <Link
        href="/m/pengembang"
        className="glass-card rounded-3xl p-4 flex items-center justify-between gap-3 hover:bg-white/60 active:scale-[0.99] transition"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-[#e6f7fa] text-[#007c92] flex items-center justify-center shrink-0">
            <Code2 className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#0f2a33]">Tim Pengembang</p>
            <p className="text-[11px] text-[#567079] truncate">
              Kenali pembuat &amp; pengembang aplikasi
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[#008fa6] shrink-0" />
      </Link>

      {/* Logout */}
      <button
        type="button"
        onClick={() => setShowLogoutModal(true)}
        className="w-full py-3.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-sm flex items-center justify-center gap-2 transition"
      >
        <LogOut className="w-4 h-4" />
        Keluar dari Akun
      </button>

      <LogoutConfirmModal
        open={showLogoutModal}
        loading={loggingOut}
        onCancel={() => setShowLogoutModal(false)}
        onConfirm={handleLogout}
      />
    </div>
  );
}
