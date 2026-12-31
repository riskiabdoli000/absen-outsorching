"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  CalendarOff,
  ClipboardList,
  Clock,
  MapPin,
  PieChart,
  ShieldCheck,
} from "lucide-react";
import { formatDuration, formatTimeWib } from "@/lib/time";
import { getAvatarImage } from "@/lib/avatar";

interface DashboardData {
  user: {
    id: number;
    nik: string;
    name: string;
    gender: "LAKI_LAKI" | "PEREMPUAN" | null;
    avatarUrl?: string | null;
    companyName: string | null;
    position: { id: number; name: string } | null;
    site: { id: number; name: string; radiusMeters: number } | null;
    shift: {
      id: number;
      name: string;
      startTime: string;
      endTime: string;
      isOvernight: boolean;
    } | null;
  };
  todayDate: string;
  isHolidayToday?: boolean;
  holidayReason?: string | null;
  offDaysLabel?: string;
  yesterdayCompletedOvernight?: {
    dateStr: string;
    shiftName: string;
    checkInTimeLabel: string;
    checkOutTimeLabel: string;
  } | null;
  effectiveShift?: {
    id?: number;
    name: string;
    startTime: string;
    endTime: string;
    isOvernight: boolean;
    isCustomSchedule?: boolean;
    ruleSummary?: string | null;
  } | null;
  activeAttendance: {
    id: number;
    date: string;
    checkInTime: string | null;
    checkOutTime: string | null;
    status: string;
    checkInDistance: number | null;
    allowOutsideCheckOut?: boolean;
    dinasStage?: string;
    midCheckOutTime?: string | null;
    dinasCheckInTime?: string | null;
    dinasCheckInNotes?: string | null;
    logbook?: {
      id: number;
      workActivity: string;
      submittedAt: string;
      photos: Array<{ id: number; fileUrl: string }>;
    } | null;
    shift?: {
      id: number;
      name: string;
      startTime: string;
      endTime: string;
    } | null;
  } | null;
  monthlySummary: {
    hadir: number;
    terlambat: number;
    izin: number;
    totalWorkMinutes: number;
  };
  pendingLeavesCount: number;
  weeklyChart: Array<{
    dateStr: string;
    dayLabel: string;
    workHours: number;
    status: string;
  }>;
}

const STATUS_BADGE: Record<string, string> = {
  HADIR: "bg-emerald-100 text-emerald-800 border-emerald-200",
  TERLAMBAT: "bg-amber-100 text-amber-800 border-amber-200",
  IZIN: "bg-sky-100 text-sky-800 border-sky-200",
  SAKIT: "bg-rose-100 text-rose-800 border-rose-200",
  CUTI: "bg-indigo-100 text-indigo-800 border-indigo-200",
  LIBUR: "bg-rose-100 text-rose-800 border-rose-200",
};

function getWibGreeting(hour: number): string {
  if (hour >= 4 && hour < 11) return "Selamat Pagi!";
  if (hour >= 11 && hour < 15) return "Selamat Siang!";
  if (hour >= 15 && hour < 18) return "Selamat Sore!";
  return "Selamat Malam!";
}

export default function MobileHomePage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [clock, setClock] = useState("");
  const [dateLabel, setDateLabel] = useState("");
  const [greeting, setGreeting] = useState("Selamat Datang!");

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClock(
        now.toLocaleTimeString("id-ID", {
          timeZone: "Asia/Jakarta",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
      setDateLabel(
        now.toLocaleDateString("id-ID", {
          timeZone: "Asia/Jakarta",
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      );
      const wibHour = Number(
        now.toLocaleTimeString("en-US", {
          timeZone: "Asia/Jakarta",
          hour: "2-digit",
          hour12: false,
        })
      );
      setGreeting(getWibGreeting(wibHour));
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    fetch("/api/employee/dashboard")
      .then((res) => res.json())
      .then((json) => {
        if (!json.error) setData(json);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-5 space-y-4 animate-pulse">
        <div className="h-14 rounded-2xl bg-slate-200" />
        <div className="h-44 rounded-3xl bg-teal-700/20" />
        <div className="h-32 rounded-2xl bg-slate-200" />
        <div className="grid grid-cols-3 gap-3">
          <div className="h-20 rounded-2xl bg-slate-200" />
          <div className="h-20 rounded-2xl bg-slate-200" />
          <div className="h-20 rounded-2xl bg-slate-200" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-6 text-center text-sm text-slate-600">
        Gagal memuat data dashboard. Silakan muat ulang halaman.
      </div>
    );
  }

  const { user, activeAttendance, monthlySummary } = data;
  const avatarSrc = getAvatarImage(
    user.position?.name,
    user.gender,
    user.avatarUrl
  );

  const isLiburMarkedToday = activeAttendance?.status === "LIBUR";
  const isLeaveToday =
    activeAttendance &&
    ["IZIN", "SAKIT", "CUTI"].includes(activeAttendance.status);
  const hasCheckedIn = Boolean(activeAttendance?.checkInTime);
  const hasCheckedOut = Boolean(activeAttendance?.checkOutTime);
  const isDinasActive = activeAttendance?.dinasStage === "ACTIVE";
  const isDinasCompleted = activeAttendance?.dinasStage === "COMPLETED";
  const isHolidayToday = Boolean(
    data.isHolidayToday && !hasCheckedIn && !isLeaveToday && !isLiburMarkedToday
  );

  const isSecurity = (user.position?.name ?? "")
    .toLowerCase()
    .includes("security");

  const heroTitle = isLiburMarkedToday
    ? "Hari Ini Jadwal Libur"
    : isLeaveToday
      ? `Status: ${activeAttendance?.status}`
      : isHolidayToday
        ? "Hari Ini Hari Libur"
        : !hasCheckedIn
          ? "Siap Bertugas Hari Ini"
          : !hasCheckedOut
            ? isDinasActive
              ? "Sedang Tugas Dinas"
              : "Sedang Bertugas"
            : "Tugas Hari Ini Selesai";

  const displayShift =
    data.effectiveShift ??
    activeAttendance?.shift ??
    (isSecurity ? null : user.shift);
  const heroSubtitle = isLiburMarkedToday
    ? `${user.position?.name || "Security"} • Jadwal libur rolling hari ini telah tercatat`
    : isHolidayToday
      ? `${user.position?.name || "Outsourcing"} • Libur rutin (${data.offDaysLabel || "Sabtu, Minggu"}) — Tidak perlu absen hari ini`
      : displayShift
        ? `${user.position?.name || "Outsourcing"} • ${displayShift.name} (${displayShift.startTime} - ${displayShift.endTime})${
            data.effectiveShift?.isCustomSchedule &&
            data.effectiveShift.ruleSummary
              ? ` • ${data.effectiveShift.ruleSummary}`
              : ""
          }`
        : isSecurity
          ? `${user.position?.name || "Security"} • ${
              data.yesterdayCompletedOvernight
                ? `Pulang shift malam (${data.yesterdayCompletedOvernight.checkOutTimeLabel} WIB) • `
                : ""
            }Rolling Shift (08:00 - 20:00 / 20:00 - 08:00)`
          : `${user.position?.name || "Outsourcing"} • ${user.site?.name || "BBPOM Palembang"}`;

  const ctaHref = "/m/profil";
  const ctaLabel = "Lihat Jadwal";

  return (
    <div className="px-4 pt-5 pb-4 space-y-4">
      {/* Top Greeting Bar */}
      <div className="flex items-center justify-between gap-3">
        <Link href="/m/profil" className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-full bg-white/75 backdrop-blur-md border border-white shadow-sm overflow-hidden shrink-0">
            <img
              src={avatarSrc}
              alt={user.position?.name || "Avatar"}
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-[#567079] font-medium">{greeting}</p>
            <h1 className="text-sm font-extrabold text-[#0f2a33] truncate">
              {user.name}
            </h1>
          </div>
        </Link>

        <div className="text-right shrink-0 glass-card rounded-2xl px-3 py-1.5">
          <p className="text-[10px] text-[#567079] font-medium">
            {dateLabel || "Hari ini"}
          </p>
          <p className="text-xs font-extrabold font-mono text-[#007c92]">
            {clock || "--:--:--"} <span className="text-[10px]">WIB</span>
          </p>
        </div>
      </div>

      {/* Hero Character Card (Cyan-Teal Glass) */}
      <div className="relative rounded-[1.75rem] bg-gradient-to-br from-[#006b7f]/95 via-[#009cb3]/92 to-[#20c5d8]/92 backdrop-blur-xl border border-white/30 text-white overflow-hidden shadow-[0_16px_40px_rgba(0,118,138,0.24)] min-h-[176px] flex items-center">
        {/* Subtle glass specular highlight */}
        <div className="absolute -left-10 -top-10 w-40 h-40 rounded-full bg-[#67e8f9]/25 blur-2xl pointer-events-none" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none" />

        {/* Left Content */}
        <div className="relative z-10 w-[63%] p-5 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold bg-white/15 backdrop-blur-md border border-white/25 px-2.5 py-1 rounded-full text-cyan-50">
            <MapPin className="w-3 h-3" />
            <span className="truncate">{user.site?.name || "BBPOM Palembang"}</span>
          </div>

          <h2 className="text-lg font-extrabold leading-tight tracking-tight">
            {heroTitle}
          </h2>

          <p className="text-[11px] text-cyan-50/90 leading-relaxed">
            {heroSubtitle}
          </p>

          <div className="pt-1">
            <Link
              href={ctaHref}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/95 hover:bg-white active:scale-[0.98] text-[#006b7f] text-xs font-bold shadow-md transition"
            >
              {ctaLabel}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Right Character Image */}
        <div className="absolute right-0 bottom-0 h-full w-[42%] flex items-end justify-end pointer-events-none select-none">
          <img
            src={avatarSrc}
            alt={`Karakter ${user.position?.name || "Karyawan"}`}
            className="h-[95%] w-auto max-w-none object-contain object-bottom drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)]"
          />
        </div>
      </div>

      {/* Pengingat Logbook Wajib Jika Sudah Check-In Namun Belum Mengisi Logbook */}
      {hasCheckedIn &&
        !hasCheckedOut &&
        (activeAttendance?.status === "HADIR" ||
          activeAttendance?.status === "TERLAMBAT") &&
        !activeAttendance?.logbook && (
          <Link
            href="/m/absen"
            className="block rounded-3xl bg-amber-50/90 border border-amber-200 p-4 shadow-xs hover:bg-amber-50 transition"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="w-9 h-9 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                  <ClipboardList className="w-4 h-4" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-xs font-extrabold text-amber-950">
                    Logbook Pekerjaan Hari Ini Belum Diisi
                  </p>
                  <p className="text-[11px] text-amber-800 leading-snug">
                    Anda sudah absen masuk. Isi logbook kegiatan hari ini
                    sebelum melakukan absen pulang.
                  </p>
                </div>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-600 text-white text-[10px] font-extrabold">
                Isi
                <ArrowRight className="w-3 h-3" />
              </span>
            </div>
          </Link>
        )}

      {/* Status Absensi Hari Ini */}
      <div className="glass-card rounded-3xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[#0f2a33] flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[#008fa6]" />
            Status Absensi Hari Ini
          </h3>
          {activeAttendance ? (
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                STATUS_BADGE[activeAttendance.status] ||
                "bg-white/70 text-slate-700"
              }`}
            >
              {activeAttendance.status}
            </span>
          ) : isHolidayToday ? (
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]">
              Hari Libur
            </span>
          ) : (
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/70 text-[#567079] border border-white">
              Belum Absen
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="glass-tile rounded-2xl p-3">
            <p className="text-[11px] text-[#567079]">Jam Masuk</p>
            <p className="text-lg font-bold text-[#0f2a33] font-mono mt-0.5">
              {formatTimeWib(activeAttendance?.checkInTime)}
            </p>
          </div>
          <div className="glass-tile rounded-2xl p-3">
            <p className="text-[11px] text-[#567079]">Jam Pulang</p>
            <p className="text-lg font-bold text-[#0f2a33] font-mono mt-0.5">
              {formatTimeWib(activeAttendance?.checkOutTime)}
            </p>
          </div>
        </div>

        {isHolidayToday && (
          <div className="mt-3 rounded-2xl bg-[#e6f7fa]/85 backdrop-blur-md border border-[#bfeaf2] p-2.5 text-xs text-[#006b7f] font-semibold flex items-center justify-center gap-1.5 text-center">
            <CalendarOff className="w-4 h-4 shrink-0" />
            {data.holidayReason || "Hari libur rutin"} — Tidak perlu absen hari ini.
          </div>
        )}

        {hasCheckedIn && !hasCheckedOut && isDinasActive && (
          <div className="mt-3 rounded-2xl bg-amber-50/90 backdrop-blur-md border border-amber-200 p-2.5 text-xs text-amber-900 font-semibold text-center">
            Mode Dinas Aktif (Masuk Dinas{" "}
            {formatTimeWib(activeAttendance?.dinasCheckInTime)}) — Pulang bebas
            radius kantor.
          </div>
        )}

        {hasCheckedIn &&
          !hasCheckedOut &&
          !isDinasActive &&
          activeAttendance?.allowOutsideCheckOut && (
            <div className="mt-3 rounded-2xl bg-emerald-50/90 backdrop-blur-md border border-emerald-200 p-2.5 text-xs text-emerald-900 font-semibold text-center">
              Izin Pulang Luar Area telah dibuka Admin.
            </div>
          )}

        {hasCheckedIn && hasCheckedOut && (
          <div className="mt-3 rounded-2xl bg-cyan-50/80 backdrop-blur-md border border-cyan-200/80 p-2.5 text-xs text-[#006b7f] font-semibold flex flex-col items-center justify-center gap-1 text-center">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Absensi hari ini sudah lengkap. Terima kasih!
            </span>
            {isDinasCompleted && (
              <span className="text-[11px] font-medium text-[#007c92]">
                Dinas Lanjutan: Keluar{" "}
                {formatTimeWib(activeAttendance?.midCheckOutTime)} &bull; Masuk
                Dinas {formatTimeWib(activeAttendance?.dinasCheckInTime)}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Ringkasan Bulan Ini */}
      <div>
        <div className="flex items-center justify-between px-1 mb-2.5">
          <h3 className="text-xs font-bold text-[#567079] uppercase tracking-wider">
            Rekap Bulan Ini
          </h3>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#007c92]">
            <Briefcase className="w-3 h-3" />
            {user.position?.name || "Outsourcing"}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="glass-card rounded-2xl p-3.5 text-center">
            <p className="text-2xl font-extrabold text-[#008fa6]">
              {monthlySummary.hadir}
            </p>
            <p className="text-[11px] font-medium text-[#567079] mt-0.5">
              Tepat Waktu
            </p>
          </div>
          <div className="glass-card rounded-2xl p-3.5 text-center">
            <p className="text-2xl font-extrabold text-amber-600">
              {monthlySummary.terlambat}
            </p>
            <p className="text-[11px] font-medium text-[#567079] mt-0.5">
              Terlambat
            </p>
          </div>
          <div className="glass-card rounded-2xl p-3.5 text-center">
            <p className="text-2xl font-extrabold text-sky-600">
              {monthlySummary.izin}
            </p>
            <p className="text-[11px] font-medium text-[#567079] mt-0.5">
              Izin / Cuti
            </p>
          </div>
        </div>

        <div className="mt-2.5 glass-card rounded-2xl px-4 py-3 flex items-center justify-between">
          <span className="text-xs text-[#567079] font-medium">
            Total Jam Kerja Bulan Ini
          </span>
          <span className="text-sm font-bold text-[#0f2a33]">
            {formatDuration(monthlySummary.totalWorkMinutes)}
          </span>
        </div>
      </div>

      {/* Kartu Grafik Pie Kehadiran */}
      {(() => {
        const total =
          monthlySummary.hadir +
          monthlySummary.terlambat +
          monthlySummary.izin;
        const onTimeRate =
          total > 0 ? Math.round((monthlySummary.hadir / total) * 100) : 0;

        const radius = 40;
        const circumference = 2 * Math.PI * radius;

        const segments = [
          {
            label: "Tepat Waktu",
            count: monthlySummary.hadir,
            color: "#009cb3",
            dotClass: "bg-[#009cb3]",
          },
          {
            label: "Terlambat",
            count: monthlySummary.terlambat,
            color: "#f59e0b",
            dotClass: "bg-amber-500",
          },
          {
            label: "Izin / Cuti",
            count: monthlySummary.izin,
            color: "#38bdf8",
            dotClass: "bg-sky-400",
          },
        ];

        let cumulativeLen = 0;

        return (
          <div className="glass-card rounded-3xl p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0f2a33] flex items-center gap-1.5">
                  <PieChart className="w-4 h-4 text-[#008fa6]" />
                  Grafik Kehadiran Bulan Ini
                </h3>
                <p className="text-[11px] text-[#567079] mt-0.5">
                  Proporsi ketepatan waktu &amp; izin
                </p>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/75 text-[#007c92] border border-cyan-200/80 shrink-0">
                {onTimeRate}% Tepat Waktu
              </span>
            </div>

            <div className="flex items-center gap-5 pt-1">
              {/* SVG Pie / Donut Chart */}
              <div className="relative w-32 h-32 shrink-0">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                  <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.75)"
                    strokeWidth="18"
                  />
                  {total > 0 &&
                    segments.map((seg) => {
                      if (seg.count <= 0) return null;
                      const segLen = (seg.count / total) * circumference;
                      const offset = cumulativeLen;
                      cumulativeLen += segLen;
                      return (
                        <circle
                          key={seg.label}
                          cx="60"
                          cy="60"
                          r={radius}
                          fill="none"
                          stroke={seg.color}
                          strokeWidth="18"
                          strokeDasharray={`${segLen} ${circumference}`}
                          strokeDashoffset={-offset}
                          className="transition-all duration-500"
                        />
                      );
                    })}
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-xl font-extrabold text-[#0f2a33] leading-none">
                    {total}
                  </span>
                  <span className="text-[10px] font-semibold text-[#567079] mt-0.5">
                    Total Hari
                  </span>
                </div>
              </div>

              {/* Detail Persentase per Kategori */}
              <div className="flex-1 space-y-2.5">
                {segments.map((seg) => {
                  const pct =
                    total > 0 ? Math.round((seg.count / total) * 100) : 0;
                  return (
                    <div
                      key={seg.label}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="inline-flex items-center gap-2 font-medium text-[#567079]">
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${seg.dotClass}`}
                        />
                        {seg.label}
                      </span>
                      <span className="font-bold text-[#0f2a33] font-mono">
                        {seg.count}{" "}
                        <span className="text-[10px] font-normal text-[#567079]">
                          ({pct}%)
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
