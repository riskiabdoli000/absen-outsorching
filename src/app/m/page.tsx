"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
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
  activeAttendance: {
    id: number;
    date: string;
    checkInTime: string | null;
    checkOutTime: string | null;
    status: string;
    checkInDistance: number | null;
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
  const avatarSrc = getAvatarImage(user.position?.name, user.gender);

  const isLeaveToday =
    activeAttendance &&
    ["IZIN", "SAKIT", "CUTI"].includes(activeAttendance.status);
  const hasCheckedIn = Boolean(activeAttendance?.checkInTime);
  const hasCheckedOut = Boolean(activeAttendance?.checkOutTime);

  const heroTitle = isLeaveToday
    ? `Status: ${activeAttendance?.status}`
    : !hasCheckedIn
      ? "Siap Bertugas Hari Ini"
      : !hasCheckedOut
        ? "Sedang Bertugas"
        : "Tugas Hari Ini Selesai";

  const heroSubtitle = user.shift
    ? `${user.position?.name || "Outsourcing"} • ${user.shift.name} (${user.shift.startTime} - ${user.shift.endTime})`
    : `${user.position?.name || "Outsourcing"} • ${user.site?.name || "BBPOM Palembang"}`;

  const ctaHref = "/m/profil";
  const ctaLabel = "Lihat Jadwal";

  return (
    <div className="px-4 pt-5 pb-4 space-y-4">
      {/* Top Greeting Bar */}
      <div className="flex items-center justify-between gap-3">
        <Link href="/m/profil" className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-full bg-teal-50 border border-teal-200 overflow-hidden shrink-0 shadow-xs">
            <img
              src={avatarSrc}
              alt={user.position?.name || "Avatar"}
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 font-medium">{greeting}</p>
            <h1 className="text-sm font-extrabold text-slate-900 truncate">
              {user.name}
            </h1>
          </div>
        </Link>

        <div className="text-right shrink-0 bg-white border border-slate-200/80 rounded-2xl px-3 py-1.5 shadow-xs">
          <p className="text-[10px] text-slate-400 font-medium">
            {dateLabel || "Hari ini"}
          </p>
          <p className="text-xs font-extrabold font-mono text-teal-700">
            {clock || "--:--:--"} <span className="text-[10px]">WIB</span>
          </p>
        </div>
      </div>

      {/* Hero Character Card (Sesuai Referensi) */}
      <div className="relative rounded-[1.75rem] bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 text-white overflow-hidden shadow-xl shadow-teal-900/15 min-h-[176px] flex items-center">
        {/* Subtle decorative highlight */}
        <div className="absolute -left-10 -top-10 w-40 h-40 rounded-full bg-teal-400/15 blur-2xl pointer-events-none" />

        {/* Left Content */}
        <div className="relative z-10 w-[63%] p-5 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold bg-white/15 backdrop-blur-xs px-2.5 py-1 rounded-full text-teal-50">
            <MapPin className="w-3 h-3" />
            <span className="truncate">{user.site?.name || "BBPOM Palembang"}</span>
          </div>

          <h2 className="text-lg font-extrabold leading-tight tracking-tight">
            {heroTitle}
          </h2>

          <p className="text-[11px] text-teal-100/90 leading-relaxed">
            {heroSubtitle}
          </p>

          <div className="pt-1">
            <Link
              href={ctaHref}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-slate-100 active:scale-[0.98] text-slate-900 text-xs font-bold shadow-md transition"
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

      {/* Status Absensi Hari Ini */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-teal-600" />
            Status Absensi Hari Ini
          </h3>
          {activeAttendance ? (
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                STATUS_BADGE[activeAttendance.status] ||
                "bg-slate-100 text-slate-700"
              }`}
            >
              {activeAttendance.status}
            </span>
          ) : (
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
              Belum Absen
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
            <p className="text-[11px] text-slate-500">Jam Masuk</p>
            <p className="text-lg font-bold text-slate-900 font-mono mt-0.5">
              {formatTimeWib(activeAttendance?.checkInTime)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
            <p className="text-[11px] text-slate-500">Jam Pulang</p>
            <p className="text-lg font-bold text-slate-900 font-mono mt-0.5">
              {formatTimeWib(activeAttendance?.checkOutTime)}
            </p>
          </div>
        </div>

        {hasCheckedIn && hasCheckedOut && (
          <div className="mt-3 rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs text-emerald-800 font-semibold flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            Absensi hari ini sudah lengkap. Terima kasih!
          </div>
        )}
      </div>

      {/* Ringkasan Bulan Ini */}
      <div>
        <div className="flex items-center justify-between px-1 mb-2.5">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Rekap Bulan Ini
          </h3>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700">
            <Briefcase className="w-3 h-3" />
            {user.position?.name || "Outsourcing"}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-xs text-center">
            <p className="text-2xl font-extrabold text-emerald-600">
              {monthlySummary.hadir}
            </p>
            <p className="text-[11px] font-medium text-slate-500 mt-0.5">
              Tepat Waktu
            </p>
          </div>
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-xs text-center">
            <p className="text-2xl font-extrabold text-amber-600">
              {monthlySummary.terlambat}
            </p>
            <p className="text-[11px] font-medium text-slate-500 mt-0.5">
              Terlambat
            </p>
          </div>
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-xs text-center">
            <p className="text-2xl font-extrabold text-sky-600">
              {monthlySummary.izin}
            </p>
            <p className="text-[11px] font-medium text-slate-500 mt-0.5">
              Izin / Cuti
            </p>
          </div>
        </div>

        <div className="mt-2.5 bg-white rounded-2xl px-4 py-3 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <span className="text-xs text-slate-500 font-medium">
            Total Jam Kerja Bulan Ini
          </span>
          <span className="text-sm font-bold text-slate-800">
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
            color: "#10b981",
            dotClass: "bg-emerald-500",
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
            color: "#0ea5e9",
            dotClass: "bg-sky-500",
          },
        ];

        let cumulativeLen = 0;

        return (
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                  <PieChart className="w-4 h-4 text-teal-600" />
                  Grafik Kehadiran Bulan Ini
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Proporsi ketepatan waktu &amp; izin
                </p>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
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
                    stroke="#f1f5f9"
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
                  <span className="text-xl font-extrabold text-slate-900 leading-none">
                    {total}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400 mt-0.5">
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
                      <span className="inline-flex items-center gap-2 font-medium text-slate-600">
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${seg.dotClass}`}
                        />
                        {seg.label}
                      </span>
                      <span className="font-bold text-slate-800 font-mono">
                        {seg.count}{" "}
                        <span className="text-[10px] font-normal text-slate-400">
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
