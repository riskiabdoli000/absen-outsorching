"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BellOff,
  BellRing,
  Briefcase,
  Building2,
  Camera,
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
import {
  formatWorkScheduleSummary,
  getDayNameId,
  type EffectiveShiftResult,
  type PositionWorkScheduleRule,
} from "@/lib/work-schedule";
import AvatarPickerModal from "@/components/AvatarPickerModal";
import LogoutConfirmModal from "@/components/LogoutConfirmModal";

interface UserProfile {
  nik: string;
  name: string;
  gender: "LAKI_LAKI" | "PEREMPUAN" | null;
  avatarUrl?: string | null;
  email: string | null;
  companyName: string | null;
  hasBoundDevice?: boolean;
  boundDeviceName?: string | null;
  position: {
    name: string;
    wfhDays?: string | null;
    offDays?: string | null;
    workSchedules?: PositionWorkScheduleRule[];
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

interface PushConfigState {
  supported: boolean;
  permission: NotificationPermission | "unsupported";
  subscribed: boolean;
  publicKey: string | null;
  checkInMinutesBefore: number;
  checkOutEnabled: boolean;
  checkOutMinutesBefore: number;
  reminderEnabled: boolean;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function subtractMinutesFromTime(hhmm: string, mins: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const total = ((h * 60 + m - mins) % 1440 + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(
    total % 60
  ).padStart(2, "0")}`;
}

export default function MobileProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [effectiveShift, setEffectiveShift] =
    useState<EffectiveShiftResult | null>(null);
  const [loading, setLoading] = useState(true);

  const [pushState, setPushState] = useState<PushConfigState>({
    supported: false,
    permission: "unsupported",
    subscribed: false,
    publicKey: null,
    checkInMinutesBefore: 30,
    checkOutEnabled: true,
    checkOutMinutesBefore: 0,
    reminderEnabled: true,
  });
  const [pushLoading, setPushLoading] = useState(false);
  const [pushMsg, setPushMsg] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [savingPw, setSavingPw] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [avatarToast, setAvatarToast] = useState<string | null>(null);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const loadPushStatus = useCallback(async () => {
    const supported =
      typeof window !== "undefined" &&
      "Notification" in window &&
      "serviceWorker" in navigator &&
      "PushManager" in window;

    let currentEndpoint = "";
    let hasBrowserSub = false;
    if (supported) {
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          currentEndpoint = sub.endpoint;
          hasBrowserSub = true;
        }
      } catch {
        // Abaikan jika SW belum siap
      }
    }

    try {
      const qs = currentEndpoint
        ? `?endpoint=${encodeURIComponent(currentEndpoint)}`
        : "";
      const res = await fetch(`/api/employee/push-subscription${qs}`, {
        cache: "no-store",
      });
      const json = await res.json();
      setPushState({
        supported,
        permission: supported ? Notification.permission : "unsupported",
        subscribed: supported ? hasBrowserSub && Boolean(json.subscribed) : false,
        publicKey: json.publicKey ?? null,
        checkInMinutesBefore: json.settings?.checkInMinutesBefore ?? 30,
        checkOutEnabled: json.settings?.checkOutEnabled ?? true,
        checkOutMinutesBefore: json.settings?.checkOutMinutesBefore ?? 0,
        reminderEnabled: json.settings?.isEnabled ?? true,
      });
    } catch {
      setPushState((prev) => ({
        ...prev,
        supported,
        permission: supported ? Notification.permission : "unsupported",
      }));
    }
  }, []);

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me")
        .then((r) => r.json())
        .then((json) => {
          if (json.user) setUser(json.user);
          if (json.effectiveShift) setEffectiveShift(json.effectiveShift);
        }),
      loadPushStatus(),
    ]).finally(() => setLoading(false));
  }, [loadPushStatus]);

  async function handleEnablePush() {
    if (!pushState.supported || !pushState.publicKey) {
      setPushMsg({
        ok: false,
        text: "Perangkat/browser Anda tidak mendukung push notifikasi atau belum memakai HTTPS.",
      });
      return;
    }

    setPushLoading(true);
    setPushMsg(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushState((prev) => ({ ...prev, permission }));
        setPushMsg({
          ok: false,
          text: "Izin notifikasi ditolak. Aktifkan izin notifikasi di pengaturan browser/HP Anda.",
        });
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const expectedKey = urlBase64ToUint8Array(pushState.publicKey);
      let sub = await reg.pushManager.getSubscription();

      // Jika browser masih memegang langganan dari VAPID key lama, unsubscribe dulu agar diperbarui
      if (sub && sub.options?.applicationServerKey) {
        const existingBytes = new Uint8Array(sub.options.applicationServerKey);
        const isSameKey =
          existingBytes.length === expectedKey.length &&
          existingBytes.every((b, idx) => b === expectedKey[idx]);
        if (!isSameKey) {
          await sub.unsubscribe().catch(() => {});
          sub = null;
        }
      }

      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: expectedKey,
        });
      }

      const res = await fetch("/api/employee/push-subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPushMsg({
          ok: false,
          text: json.error || "Gagal menyimpan langganan notifikasi.",
        });
        return;
      }

      setPushMsg({
        ok: true,
        text: json.message || "Push notifikasi pengingat absensi aktif!",
      });
      await loadPushStatus();
    } catch {
      setPushMsg({
        ok: false,
        text: "Gagal mengaktifkan push notifikasi. Pastikan aplikasi dibuka via HTTPS.",
      });
    } finally {
      setPushLoading(false);
    }
  }

  async function handleDisablePush() {
    setPushLoading(true);
    setPushMsg(null);
    try {
      let endpoint: string | undefined;
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          endpoint = sub.endpoint;
          await sub.unsubscribe().catch(() => {});
        }
      }
      const res = await fetch("/api/employee/push-subscription", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPushMsg({
          ok: false,
          text: json.error || "Gagal menonaktifkan notifikasi.",
        });
        return;
      }
      setPushMsg({
        ok: true,
        text:
          json.message || "Push notifikasi pada perangkat ini dinonaktifkan.",
      });
      await loadPushStatus();
    } catch {
      setPushMsg({
        ok: false,
        text: "Koneksi gagal saat menonaktifkan notifikasi.",
      });
    } finally {
      setPushLoading(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);

    if (newPassword.length < 6) {
      setPwMsg({
        ok: false,
        text: "Kata sandi baru minimal 6 karakter.",
      });
      return;
    }

    setSavingPw(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPwMsg({ ok: false, text: json.error || "Gagal ubah sandi." });
      } else {
        setPwMsg({ ok: true, text: json.message });
        setCurrentPassword("");
        setNewPassword("");
      }
    } catch {
      setPwMsg({
        ok: false,
        text: "Terjadi kesalahan jaringan. Coba lagi.",
      });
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

  const defaultAvatarSrc = getAvatarImage(user?.position?.name, user?.gender);
  const avatarSrc = getAvatarImage(
    user?.position?.name,
    user?.gender,
    user?.avatarUrl
  );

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
          <button
            type="button"
            onClick={() => setShowAvatarModal(true)}
            title="Ganti Avatar Profil"
            className="relative w-16 h-16 shrink-0 group focus:outline-none"
          >
            <div className="w-16 h-16 rounded-full bg-white border-2 border-white/50 shadow-lg overflow-hidden">
              <img
                src={avatarSrc}
                alt={user?.position?.name || "Avatar"}
                className="w-full h-full object-cover object-top"
              />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#0a5e70] group-hover:bg-[#005868] text-white border-2 border-white flex items-center justify-center shadow-md transition">
              <Camera className="w-3 h-3" />
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-white/15 backdrop-blur-xs px-2.5 py-0.5 rounded-full text-cyan-50">
              <ShieldCheck className="w-3 h-3" />
              {user?.position?.name || "Outsourcing"}
            </span>
            <h1 className="text-base font-extrabold leading-snug mt-1 truncate">
              {user?.name}
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <p className="text-xs text-cyan-50/85 font-mono">
                NIK: {user?.nik}
              </p>
              <button
                type="button"
                onClick={() => setShowAvatarModal(true)}
                className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/20 hover:bg-white/30 text-white border border-white/30 transition"
              >
                <Camera className="w-2.5 h-2.5" />
                Ganti Avatar
              </button>
            </div>
          </div>
        </div>
      </div>

      {avatarToast && (
        <div className="rounded-2xl bg-[#e6f7fa] border border-[#bfeaf2] px-4 py-2.5 text-xs font-bold text-[#006b7f] flex items-center justify-between gap-2">
          <span>{avatarToast}</span>
          <button
            type="button"
            onClick={() => setAvatarToast(null)}
            className="text-[11px] underline shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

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
            <div className="rounded-2xl bg-cyan-50/75 backdrop-blur-md border border-cyan-200/60 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-[#0f2a33] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#007c92]" />
                    {user?.shift?.name || "Shift Belum Diatur"}
                  </p>
                  {user?.shift && (
                    <p className="text-[11px] text-[#007c92] mt-0.5">
                      Toleransi terlambat {user.shift.lateToleranceMinutes}{" "}
                      menit
                    </p>
                  )}
                </div>
                {user?.shift && (
                  <div className="text-right shrink-0">
                    <span className="inline-block font-mono font-extrabold text-[#0f2a33] text-sm bg-white/85 px-2.5 py-1 rounded-xl border border-white">
                      {effectiveShift
                        ? `${effectiveShift.startTime} - ${effectiveShift.endTime}`
                        : `${user.shift.startTime} - ${user.shift.endTime}`}
                    </span>
                    {effectiveShift?.isCustomSchedule && (
                      <p className="text-[10px] font-bold text-amber-700 mt-1">
                        Hari ini ({effectiveShift.dayName})
                      </p>
                    )}
                  </div>
                )}
              </div>

              {user?.position?.workSchedules &&
                user.position.workSchedules.length > 0 && (
                  <div className="pt-2 border-t border-cyan-200/50 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold text-[#567079]">
                      Jam Khusus:
                    </span>
                    {user.position.workSchedules.map((ws) => (
                      <span
                        key={`prof-ws-${ws.dayOfWeek}`}
                        className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800"
                      >
                        {getDayNameId(ws.dayOfWeek)}:{" "}
                        {formatWorkScheduleSummary(ws)}
                      </span>
                    ))}
                  </div>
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

      {/* Aktifkan Push Notifikasi Pengingat Absensi */}
      <div className="glass-card rounded-3xl p-4 space-y-3 text-xs">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                pushState.subscribed
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-[#e6f7fa] text-[#007c92] border border-[#bfeaf2]"
              }`}
            >
              {pushState.subscribed ? (
                <BellRing className="w-4 h-4" />
              ) : (
                <BellOff className="w-4 h-4" />
              )}
            </span>
            <div>
              <h2 className="font-extrabold text-[#0f2a33] text-sm">
                Notifikasi Pengingat Absen
              </h2>
              <p className="text-[11px] text-[#567079] mt-0.5 leading-snug">
                Pengingat masuk{" "}
                <strong className="text-[#007c92]">
                  {pushState.checkInMinutesBefore} menit sebelum jam kerja
                </strong>
                {(effectiveShift || user?.shift) &&
                !(user?.position?.name || "").toLowerCase().includes("security")
                  ? ` (pukul ${subtractMinutesFromTime(
                      (effectiveShift ?? user!.shift)!.startTime,
                      pushState.checkInMinutesBefore
                    )} WIB)`
                  : ""}
                {pushState.checkOutEnabled
                  ? pushState.checkOutMinutesBefore > 0
                    ? ` & pulang ${pushState.checkOutMinutesBefore} menit sebelumnya`
                    : " & tepat saat jam pulang"
                  : ""}
              </p>
            </div>
          </div>

          <span
            className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full border shrink-0 ${
              pushState.permission === "denied"
                ? "bg-rose-50 text-rose-700 border-rose-200"
                : pushState.subscribed
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
            }`}
          >
            {pushState.permission === "denied"
              ? "Diblokir"
              : pushState.subscribed
                ? "Aktif"
                : "Belum Aktif"}
          </span>
        </div>

        {pushMsg && (
          <div
            className={`rounded-xl p-2.5 text-[11px] font-semibold ${
              pushMsg.ok
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-rose-50 text-rose-700 border border-rose-200"
            }`}
          >
            {pushMsg.text}
          </div>
        )}

        {!pushState.supported ? (
          <div className="rounded-2xl bg-amber-50/90 border border-amber-200 p-3 text-[11px] text-amber-900 leading-relaxed">
            Push notifikasi hanya didukung pada aplikasi PWA terinstal melalui
            HTTPS (Chrome Android atau Safari iOS 16.4+).
          </div>
        ) : pushState.permission === "denied" ? (
          <div className="rounded-2xl bg-rose-50/90 border border-rose-200 p-3 text-[11px] text-rose-800 leading-relaxed">
            Izin notifikasi sedang diblokir oleh browser/HP Anda. Buka{" "}
            <strong>Pengaturan Situs &rarr; Notifikasi &rarr; Izinkan</strong>{" "}
            lalu muat ulang halaman.
          </div>
        ) : pushState.subscribed ? (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-emerald-50/75 border border-emerald-200/80 px-3.5 py-2.5">
            <span className="text-[11px] font-semibold text-emerald-800">
              Notifikasi pengingat aktif di HP ini
            </span>
            <button
              type="button"
              disabled={pushLoading}
              onClick={handleDisablePush}
              className="py-1.5 px-3.5 rounded-full bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-[#567079] hover:text-rose-700 text-[11px] font-bold transition disabled:opacity-60 shrink-0"
            >
              {pushLoading ? "Memproses..." : "Matikan"}
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={pushLoading}
            onClick={handleEnablePush}
            className="w-full py-3 px-4 rounded-full bg-[#007c92] hover:bg-[#00687a] active:scale-[0.98] text-white font-extrabold inline-flex items-center justify-center gap-2 shadow-sm shadow-[#007c92]/25 transition disabled:opacity-60"
          >
            <BellRing className="w-4 h-4" />
            {pushLoading ? "Mengaktifkan..." : "Aktifkan Notifikasi Perangkat"}
          </button>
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

      <AvatarPickerModal
        open={showAvatarModal}
        currentAvatarUrl={user?.avatarUrl ?? null}
        defaultAvatarUrl={defaultAvatarSrc}
        hasCustomAvatar={Boolean(user?.avatarUrl)}
        positionName={user?.position?.name || "Jabatan"}
        onClose={() => setShowAvatarModal(false)}
        onSaved={(newUrl, message) => {
          setUser((prev) => (prev ? { ...prev, avatarUrl: newUrl } : prev));
          setShowAvatarModal(false);
          setAvatarToast(message);
          router.refresh();
        }}
      />

      <LogoutConfirmModal
        open={showLogoutModal}
        loading={loggingOut}
        onCancel={() => setShowLogoutModal(false)}
        onConfirm={handleLogout}
      />
    </div>
  );
}
