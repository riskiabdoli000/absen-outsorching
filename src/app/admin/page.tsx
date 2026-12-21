"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  FileClock,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  Trophy,
  Users,
  UserX,
} from "lucide-react";
import { formatDateId, formatTimeWib } from "@/lib/time";
import { getAvatarImage } from "@/lib/avatar";

interface OverviewData {
  todayDate: string;
  stats: {
    totalEmployees: number;
    hadir: number;
    terlambat: number;
    izin: number;
    belumAbsen: number;
    pendingLeaves: number;
    deviceMismatchCount?: number;
  };
  fastestCheckIns: Array<{
    rank: number;
    id: number;
    userId: number;
    nik: string;
    name: string;
    gender: "LAKI_LAKI" | "PEREMPUAN" | null;
    avatarUrl?: string | null;
    position: string;
    shiftName: string;
    shiftStartTime: string | null;
    checkInTime: string | null;
    status: string;
    isWfh?: boolean;
    isOutsideRadius: boolean;
  }>;
  positionBreakdown: Array<{
    id: number;
    name: string;
    total: number;
    hadir: number;
    terlambat: number;
    izin: number;
    libur?: number;
    belumAbsen: number;
  }>;
  recentAttendances: Array<{
    id: number;
    checkInTime: string | null;
    checkOutTime: string | null;
    status: string;
    isOutsideRadius?: boolean;
    isWfh?: boolean;
    isDeviceMismatch?: boolean;
    deviceMismatchNote?: string | null;
    user: {
      name: string;
      nik: string;
      gender?: "LAKI_LAKI" | "PEREMPUAN" | null;
      avatarUrl?: string | null;
      position: { name: string } | null;
    };
    shift: { name: string } | null;
  }>;
  absentToday: Array<{
    id: number;
    nik: string;
    name: string;
    position: string;
    shift: string;
  }>;
}

function formatTimeWithSecondsWib(date: string | null | undefined): string {
  if (!date) return "-";
  return new Date(date).toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

const RANK_STYLES: Record<
  number,
  {
    card: string;
    badge: string;
    label: string;
    ring: string;
  }
> = {
  1: {
    card: "bg-[#f2fbfd] border-[#009cb3] ring-1 ring-[#009cb3]/25 shadow-sm",
    badge: "bg-amber-500 text-white shadow-xs",
    label: "Peringkat #1 Tercepat",
    ring: "ring-2 ring-amber-400 bg-white",
  },
  2: {
    card: "bg-[#f4fafc] hover:bg-[#eaf6f9] border-[#cfe9ef]",
    badge: "bg-[#007c92] text-white",
    label: "Peringkat #2",
    ring: "ring-2 ring-[#009cb3]/45 bg-white",
  },
  3: {
    card: "bg-[#f4fafc] hover:bg-[#eaf6f9] border-[#cfe9ef]",
    badge: "bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]",
    label: "Peringkat #3",
    ring: "ring-2 ring-[#7dd3e1] bg-white",
  },
};

export default function AdminDashboardPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [absentQuery, setAbsentQuery] = useState("");

  const fetchOverview = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const json = await res.json();
      if (!json.error) setData(json);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview(false);
  }, [fetchOverview]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-[1.75rem] bg-[#009cb3]/20" />
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white/60" />
          ))}
        </div>
        <div className="h-52 rounded-3xl bg-white/60" />
        <div className="h-64 rounded-3xl bg-white/60" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-white border border-[#d4ecf2] p-8 rounded-3xl text-center space-y-3 shadow-xs">
        <p className="text-sm font-semibold text-[#0f2a33]">
          Gagal memuat ringkasan dashboard.
        </p>
        <button
          type="button"
          onClick={() => fetchOverview(true)}
          className="px-4 py-2 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-bold shadow-xs transition"
        >
          Muat Ulang Data
        </button>
      </div>
    );
  }

  const {
    stats,
    fastestCheckIns = [],
    positionBreakdown,
    recentAttendances,
    absentToday,
  } = data;

  const totalCheckedIn = stats.hadir + stats.terlambat;
  const attendanceRate =
    stats.totalEmployees > 0
      ? Math.round((totalCheckedIn / stats.totalEmployees) * 100)
      : 0;

  const filteredAbsent = absentToday.filter((emp) => {
    const q = absentQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      emp.name.toLowerCase().includes(q) ||
      emp.nik.toLowerCase().includes(q) ||
      emp.position.toLowerCase().includes(q)
    );
  });

  const kpiCards = [
    {
      label: "Total Karyawan",
      sub: "Aktif terdaftar",
      value: stats.totalEmployees,
      icon: Users,
      iconStyle: "bg-[#e6f7fa] text-[#007c92] border-[#bfeaf2]",
      href: "/admin/karyawan",
    },
    {
      label: "Hadir Tepat Waktu",
      sub:
        stats.totalEmployees > 0
          ? `${Math.round((stats.hadir / stats.totalEmployees) * 100)}% tepat waktu`
          : "0% tepat waktu",
      value: stats.hadir,
      icon: CheckCircle2,
      iconStyle: "bg-emerald-50 text-emerald-700 border-emerald-200",
      href: "/admin/absensi",
    },
    {
      label: "Terlambat",
      sub: "Melewati batas toleransi",
      value: stats.terlambat,
      icon: Clock,
      iconStyle: "bg-amber-50 text-amber-700 border-amber-200",
      href: "/admin/absensi",
    },
    {
      label: "Izin / Sakit / Cuti",
      sub: "Disetujui hari ini",
      value: stats.izin,
      icon: FileClock,
      iconStyle: "bg-sky-50 text-sky-700 border-sky-200",
      href: "/admin/izin",
    },
    {
      label: "Belum Absen",
      sub: "Menunggu check-in",
      value: stats.belumAbsen,
      icon: UserX,
      iconStyle: "bg-rose-50 text-rose-700 border-rose-200",
      href: "#belum-absen",
    },
    {
      label: "Approval Pending",
      sub: "Perlu tinjauan admin",
      value: stats.pendingLeaves,
      icon: AlertCircle,
      iconStyle: "bg-indigo-50 text-indigo-700 border-indigo-200",
      href: "/admin/izin",
    },
  ];

  return (
    <div className="space-y-6 pb-6">
      {/* Hero Summary Card (Solid Cyan-Teal) */}
      <section className="animate-admin-up relative rounded-[1.75rem] bg-[#007c92] border border-[#00687a] text-white overflow-hidden shadow-md p-6 lg:p-7">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#00687a] border border-white/20 px-3 py-1 rounded-full text-cyan-50">
                <MapPin className="w-3.5 h-3.5" />
                BBPOM di Palembang
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-[#00687a] border border-white/20 px-3 py-1 rounded-full text-cyan-50">
                <Sparkles className="w-3.5 h-3.5" />
                {formatDateId(new Date(`${data.todayDate}T00:00:00+07:00`))} (
                {data.todayDate})
              </span>
              {(stats.deviceMismatchCount ?? 0) > 0 && (
                <Link
                  href="/admin/absensi"
                  className="inline-flex items-center gap-1.5 text-[11px] font-extrabold bg-rose-500 hover:bg-rose-600 text-white px-3 py-1 rounded-full transition"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {stats.deviceMismatchCount} Absen Perangkat Lain
                </Link>
              )}
            </div>

            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight">
              Dashboard Kehadiran Hari Ini
            </h1>
            <p className="text-xs sm:text-sm text-cyan-50/90 leading-relaxed">
              Pantau rekapitulasi absensi tenaga alih daya secara real-time,
              posisi check-in tercepat, dan status pengajuan izin dalam satu
              layar.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <Link
                href="/admin/absensi"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-[#e6f7fa] active:scale-[0.98] text-[#006b7f] text-xs font-extrabold shadow-xs transition"
              >
                Monitoring Absensi
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/admin/izin"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#00687a] hover:bg-[#005868] border border-white/25 text-white text-xs font-bold transition"
              >
                Approval Izin
                {stats.pendingLeaves > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-[#0b2830] text-[10px] font-extrabold">
                    {stats.pendingLeaves}
                  </span>
                )}
              </Link>
              <button
                type="button"
                onClick={() => fetchOverview(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-[#0b2830]/35 hover:bg-[#0b2830]/50 border border-white/20 text-white text-xs font-semibold transition disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                {refreshing ? "Menyegarkan..." : "Segarkan"}
              </button>
            </div>
          </div>

          {/* Attendance Rate Mini Widget */}
          <div className="shrink-0 bg-[#00687a] border border-white/20 rounded-3xl p-4 sm:p-5 min-w-[230px]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-100">
                  Tingkat Kehadiran
                </p>
                <p className="text-3xl font-extrabold mt-0.5 tabular-nums">
                  {attendanceRate}%
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#007c92] border border-white/25 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-white" />
              </div>
            </div>
            <div className="mt-3 h-2 w-full rounded-full bg-[#0b2830]/35 overflow-hidden">
              <div
                className="h-full rounded-full bg-white transition-all duration-700 ease-out"
                style={{ width: `${attendanceRate}%` }}
              />
            </div>
            <p className="text-[11px] text-cyan-50/90 mt-2 font-medium">
              {totalCheckedIn} dari {stats.totalEmployees} karyawan sudah masuk
            </p>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((c, idx) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              href={c.href}
              style={{ animationDelay: `${idx * 65}ms` }}
              className="animate-admin-up group bg-white border border-[#d4ecf2] rounded-2xl p-4 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
            >
              <div className="flex items-center justify-between mb-3">
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-transform duration-300 group-hover:scale-105 ${c.iconStyle}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#567079]/40 group-hover:text-[#007c92] group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="text-2xl font-extrabold text-[#0f2a33] tabular-nums">
                {c.value}
              </p>
              <p className="text-xs font-bold text-[#0f2a33] mt-0.5">
                {c.label}
              </p>
              <p className="text-[11px] text-[#567079] mt-0.5 truncate">
                {c.sub}
              </p>
            </Link>
          );
        })}
      </section>

      {/* Spotlight Card: Top 3 Masuk Paling Cepat Hari Ini */}
      <section
        style={{ animationDelay: "180ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-5 lg:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#007c92] text-white flex items-center justify-center shadow-xs">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base lg:text-lg font-extrabold text-[#0f2a33]">
                  3 Karyawan Masuk Paling Cepat
                </h2>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#e6f7fa] text-[#007c92] border border-[#bfeaf2]">
                  Check-In Terawal
                </span>
              </div>
              <p className="text-xs text-[#567079]">
                Apresiasi karyawan outsourcing dengan waktu check-in paling
                cepat hari ini
              </p>
            </div>
          </div>

          <Link
            href="/admin/absensi"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#007c92] hover:text-[#005868] bg-white/80 hover:bg-white px-3.5 py-2 rounded-full border border-[#bfeaf2] transition"
          >
            Lihat Log Absensi
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {fastestCheckIns.length === 0 ? (
          <div className="bg-[#f4fafc] border border-[#dceff4] rounded-2xl p-8 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#e6f7fa] text-[#008fa6] border border-[#bfeaf2] flex items-center justify-center mx-auto">
              <Clock className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold text-[#0f2a33]">
              Belum Ada Data Check-In Hari Ini
            </p>
            <p className="text-xs text-[#567079]">
              Peringkat 3 karyawan paling cepat masuk akan tampil otomatis
              begitu ada karyawan yang melakukan absen masuk.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {fastestCheckIns.map((emp, idx) => {
              const style = RANK_STYLES[emp.rank] ?? RANK_STYLES[3];
              const avatarSrc = getAvatarImage(
                emp.position,
                emp.gender,
                emp.avatarUrl
              );

              return (
                <div
                  key={emp.id}
                  style={{ animationDelay: `${240 + idx * 90}ms` }}
                  className={`animate-admin-up rounded-2xl border p-4 transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between gap-4 ${style.card}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-1 rounded-full ${style.badge}`}
                    >
                      <Award className="w-3.5 h-3.5" />
                      {style.label}
                    </span>

                    <span
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                        emp.status === "HADIR"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}
                    >
                      {emp.status === "HADIR" ? "Tepat Waktu" : emp.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-14 h-14 rounded-2xl overflow-hidden shrink-0 ${style.ring}`}
                    >
                      <img
                        src={avatarSrc}
                        alt={emp.name}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#0f2a33] truncate">
                        {emp.name}
                      </p>
                      <p className="text-xs font-semibold text-[#007c92] truncate">
                        {emp.position}
                      </p>
                      <p className="text-[11px] text-[#567079] truncate mt-0.5">
                        {emp.shiftName}
                        {emp.shiftStartTime ? ` (${emp.shiftStartTime})` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#bfeaf2]/70 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#567079]">
                      Jam Masuk
                    </span>
                    <div className="flex items-center gap-1.5">
                      {emp.isWfh ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 border border-violet-200">
                          WFH
                        </span>
                      ) : (
                        emp.isOutsideRadius && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200">
                            Dinas
                          </span>
                        )
                      )}
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e6f7fa] border border-[#bfeaf2] text-xs font-extrabold font-mono text-[#006b7f]">
                        <Clock className="w-3 h-3 text-[#008fa6]" />
                        {formatTimeWithSecondsWib(emp.checkInTime)} WIB
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Breakdown per Jabatan Hari Ini */}
      <section
        style={{ animationDelay: "260ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#e4f2f6] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-[#0f2a33]">
              Kehadiran per Jabatan Hari Ini
            </h2>
            <p className="text-xs text-[#567079]">
              Distribusi kedisiplinan berdasarkan bidang tugas outsourcing
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[#567079]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Hadir
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              Terlambat
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
              Izin/Cuti
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-300" />
              Belum Absen
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#eef8fb] text-[#0f2a33] text-[11px] uppercase tracking-wider">
              <tr>
                <th className="text-left px-6 py-3.5 font-bold">Jabatan</th>
                <th className="text-center px-4 py-3.5 font-bold">Total</th>
                <th className="text-center px-4 py-3.5 font-bold">Hadir</th>
                <th className="text-center px-4 py-3.5 font-bold">Terlambat</th>
                <th className="text-center px-4 py-3.5 font-bold">Izin/Cuti</th>
                <th className="text-center px-4 py-3.5 font-bold">
                  Belum Absen
                </th>
                <th className="text-left px-6 py-3.5 font-bold min-w-[180px]">
                  Progress Kehadiran
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef6f8]">
              {positionBreakdown.map((pos) => {
                const pct = (val: number) =>
                  pos.total > 0 ? (val / pos.total) * 100 : 0;
                const presentPct =
                  pos.total > 0
                    ? Math.round(((pos.hadir + pos.terlambat) / pos.total) * 100)
                    : 0;

                return (
                  <tr
                    key={pos.id}
                    className="hover:bg-[#f4fafc] transition-colors"
                  >
                    <td className="px-6 py-3.5 font-bold text-[#0f2a33]">
                      <div className="flex items-center gap-2">
                        <span>{pos.name}</span>
                        {(pos.libur ?? 0) > 0 && (
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                            Libur ({pos.libur})
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center font-extrabold text-[#0f2a33] tabular-nums">
                      {pos.total}
                    </td>
                    <td className="px-4 py-3.5 text-center font-bold text-emerald-700 tabular-nums">
                      {pos.hadir}
                    </td>
                    <td className="px-4 py-3.5 text-center font-bold text-amber-700 tabular-nums">
                      {pos.terlambat}
                    </td>
                    <td className="px-4 py-3.5 text-center font-bold text-sky-700 tabular-nums">
                      {pos.izin}
                    </td>
                    <td className="px-4 py-3.5 text-center font-bold text-rose-700 tabular-nums">
                      {pos.belumAbsen}
                    </td>
                    <td className="px-6 py-3.5">
                      {(pos.libur ?? 0) >= pos.total && pos.total > 0 ? (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#e6f7fa] border border-[#bfeaf2] text-[11px] font-bold text-[#006b7f]">
                          Jadwal Libur Rutin
                        </span>
                      ) : (
                        <div className="flex items-center gap-2.5">
                          <div className="flex-1 h-2.5 rounded-full bg-slate-200/70 overflow-hidden flex">
                            {pos.hadir > 0 && (
                              <div
                                className="h-full bg-emerald-500 transition-all duration-500"
                                style={{ width: `${pct(pos.hadir)}%` }}
                              />
                            )}
                            {pos.terlambat > 0 && (
                              <div
                                className="h-full bg-amber-400 transition-all duration-500"
                                style={{ width: `${pct(pos.terlambat)}%` }}
                              />
                            )}
                            {pos.izin > 0 && (
                              <div
                                className="h-full bg-sky-400 transition-all duration-500"
                                style={{ width: `${pct(pos.izin)}%` }}
                              />
                            )}
                            {pos.belumAbsen > 0 && (
                              <div
                                className="h-full bg-rose-300/80 transition-all duration-500"
                                style={{ width: `${pct(pos.belumAbsen)}%` }}
                              />
                            )}
                          </div>
                          <span className="text-xs font-extrabold text-[#007c92] w-10 text-right tabular-nums">
                            {presentPct}%
                          </span>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Aktivitas Terbaru & Belum Absen */}
      <section className="grid lg:grid-cols-2 gap-6">
        {/* Aktivitas Absen Terbaru */}
        <div
          style={{ animationDelay: "320ms" }}
          className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl overflow-hidden flex flex-col"
        >
          <div className="px-6 py-4 border-b border-[#e4f2f6] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-[#0f2a33]">
                Aktivitas Absen Terbaru
              </h2>
              <p className="text-xs text-[#567079]">
                Log check-in dan check-out terakhir hari ini
              </p>
            </div>
            <Link
              href="/admin/absensi"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#007c92] hover:text-[#005868] bg-[#f4fafc] px-3 py-1.5 rounded-full border border-[#bfeaf2] transition"
            >
              Lihat Semua
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {recentAttendances.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#567079]">
              Belum ada aktivitas absensi hari ini.
            </div>
          ) : (
            <div className="divide-y divide-[#eef6f8] max-h-[420px] overflow-y-auto">
              {recentAttendances.map((att) => {
                const avatarSrc = getAvatarImage(
                  att.user.position?.name,
                  att.user.gender,
                  att.user.avatarUrl
                );

                return (
                  <div
                    key={att.id}
                    className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-[#f4fafc] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white/90 border border-[#bfeaf2] overflow-hidden shrink-0">
                        <img
                          src={avatarSrc}
                          alt={att.user.name}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#0f2a33] truncate">
                          {att.user.name}
                        </p>
                        <p className="text-[11px] text-[#567079] truncate">
                          {att.user.position?.name || "-"} &bull;{" "}
                          {att.shift?.name || "-"}
                        </p>
                        {att.isDeviceMismatch && att.deviceMismatchNote && (
                          <p className="text-[10px] font-bold text-rose-700 mt-0.5 truncate">
                            &#9888; {att.deviceMismatchNote}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-extrabold text-[#0f2a33] font-mono">
                        {formatTimeWib(att.checkInTime)} -{" "}
                        {formatTimeWib(att.checkOutTime)}
                      </span>
                      <div className="mt-1 flex items-center justify-end gap-1 flex-wrap">
                        {att.isDeviceMismatch && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            Perangkat Lain
                          </span>
                        )}
                        {att.isWfh ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]">
                            WFH
                          </span>
                        ) : att.isOutsideRadius &&
                          (att.status === "HADIR" ||
                            att.status === "TERLAMBAT") ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200">
                            Dinas
                          </span>
                        ) : null}
                        <span
                          className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                            att.status === "HADIR"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : att.status === "TERLAMBAT"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-sky-50 text-sky-700 border-sky-200"
                          }`}
                        >
                          {att.status}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Belum Absen Hari Ini */}
        <div
          id="belum-absen"
          style={{ animationDelay: "380ms" }}
          className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl overflow-hidden flex flex-col"
        >
          <div className="px-6 py-4 border-b border-[#e4f2f6] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-[#0f2a33]">
                Belum Absen Hari Ini ({absentToday.length})
              </h2>
              <p className="text-xs text-[#567079]">
                Karyawan aktif yang belum tercatat check-in/izin
              </p>
            </div>

            {absentToday.length > 0 && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#008fa6] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={absentQuery}
                  onChange={(e) => setAbsentQuery(e.target.value)}
                  placeholder="Cari nama / NIK..."
                  className="pl-8 pr-3 py-1.5 rounded-full bg-white/80 border border-[#bfeaf2] text-xs text-[#0f2a33] placeholder:text-[#567079]/65 focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6] w-44"
                />
              </div>
            )}
          </div>

          {absentToday.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <p className="text-sm text-emerald-700 font-bold">
                Semua karyawan aktif sudah melakukan absensi hari ini.
              </p>
            </div>
          ) : filteredAbsent.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#567079]">
              Tidak ditemukan karyawan dengan kata kunci &ldquo;{absentQuery}&rdquo;.
            </div>
          ) : (
            <div className="divide-y divide-[#eef6f8] max-h-[420px] overflow-y-auto">
              {filteredAbsent.map((emp) => (
                <div
                  key={emp.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-[#f4fafc] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#0f2a33] truncate">
                      {emp.name}
                    </p>
                    <p className="text-[11px] text-[#567079] font-mono">
                      {emp.nik}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]">
                      {emp.position}
                    </span>
                    <p className="text-[11px] text-[#567079] mt-0.5">
                      {emp.shift}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}