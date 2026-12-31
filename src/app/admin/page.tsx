"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  Clock,
  FileClock,
  Filter,
  MapPin,
  PieChart,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trophy,
  Users,
  UserX,
} from "lucide-react";
import { formatDateId, formatTimeWib, getWibDateString } from "@/lib/time";
import { getAvatarImage } from "@/lib/avatar";
import AdminCalendarPicker from "@/components/AdminCalendarPicker";

const MONTH_OPTIONS = [
  { value: "all", label: "Semua Bulan" },
  { value: "01", label: "Januari" },
  { value: "02", label: "Februari" },
  { value: "03", label: "Maret" },
  { value: "04", label: "April" },
  { value: "05", label: "Mei" },
  { value: "06", label: "Juni" },
  { value: "07", label: "Juli" },
  { value: "08", label: "Agustus" },
  { value: "09", label: "September" },
  { value: "10", label: "Oktober" },
  { value: "11", label: "November" },
  { value: "12", label: "Desember" },
];

interface ChartBarItem {
  key: string;
  label: string;
  subLabel: string;
  tooltipTitle: string;
  isHighlight: boolean;
  hadir: number;
  terlambat: number;
  izin: number;
  libur: number;
  alpha: number;
}

interface OverviewData {
  viewerRole?: string;
  todayDate: string;
  positions?: Array<{ id: number; name: string }>;
  stats: {
    totalEmployees: number;
    hadir: number;
    terlambat: number;
    izin: number;
    libur?: number;
    alpha?: number;
    belumAbsen: number;
    pendingLeaves: number;
    deviceMismatchCount?: number;
  };
  chartData?: {
    mode: "DAILY_7" | "WEEKLY_MONTH" | "MONTHLY_YEAR";
    filters: {
      year: string;
      month: string;
      day: string;
      positionId: string;
    };
    periodLabel: string;
    positionLabel: string;
    barTitle: string;
    barSubtitle: string;
    pieTitle: string;
    pieSubtitle: string;
    isSingleDay: boolean;
    totalEmployeesScoped: number;
    attendanceRateScoped: number;
    bars: ChartBarItem[];
    pie: {
      hadir: number;
      terlambat: number;
      izin: number;
      libur: number;
      alpha: number;
      belumAbsen: number;
    };
  };
  weeklyTrend?: Array<{
    dateStr: string;
    dayLabel: string;
    shortDate: string;
    hadir: number;
    terlambat: number;
    izin: number;
    libur: number;
    alpha: number;
  }>;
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
  const todayDefault = useMemo(() => getWibDateString(new Date()), []);
  const [defYear, defMonth, defDay] = todayDefault.split("-");

  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [chartRefreshing, setChartRefreshing] = useState(false);
  const [absentQuery, setAbsentQuery] = useState("");
  const [activeBarIdx, setActiveBarIdx] = useState<number | null>(null);
  const [activePieKey, setActivePieKey] = useState<string | null>(null);

  const [chartYear, setChartYear] = useState(defYear);
  const [chartMonth, setChartMonth] = useState(defMonth);
  const [chartDay, setChartDay] = useState(defDay);
  const [chartPositionId, setChartPositionId] = useState("all");

  const fetchOverview = useCallback(
    async (isManual = false, isChartFilter = false) => {
      if (isManual) setRefreshing(true);
      if (isChartFilter) setChartRefreshing(true);
      try {
        const qs = new URLSearchParams({
          chartYear,
          chartMonth,
          chartDay: chartMonth === "all" ? "all" : chartDay,
          chartPositionId,
        });
        const res = await fetch(`/api/admin/overview?${qs.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!json.error) setData(json);
      } finally {
        setLoading(false);
        setRefreshing(false);
        setChartRefreshing(false);
      }
    },
    [chartYear, chartMonth, chartDay, chartPositionId]
  );

  useEffect(() => {
    fetchOverview(false, data !== null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    positions: positionOptions = [],
    chartData,
    weeklyTrend = [],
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

  // Opsi Tahun & Tanggal untuk filter grafik
  const baseYearNum = Number(defYear);
  const yearOptions = Array.from(
    new Set([baseYearNum - 1, baseYearNum, baseYearNum + 1, Number(chartYear)])
  ).sort((a, b) => a - b);

  function handleYearSelect(nextYear: string) {
    setChartYear(nextYear);
    setActiveBarIdx(null);
    if (chartMonth !== "all" && chartDay !== "all") {
      const maxD = new Date(
        Date.UTC(Number(nextYear), Number(chartMonth), 0)
      ).getUTCDate();
      if (Number(chartDay) > maxD) {
        setChartDay(String(maxD).padStart(2, "0"));
      }
    }
  }

  function handleMonthSelect(nextMonth: string) {
    setChartMonth(nextMonth);
    setActiveBarIdx(null);
    if (nextMonth === "all") {
      setChartDay("all");
    } else if (chartDay !== "all") {
      const maxD = new Date(
        Date.UTC(Number(chartYear), Number(nextMonth), 0)
      ).getUTCDate();
      if (Number(chartDay) > maxD) {
        setChartDay(String(maxD).padStart(2, "0"));
      }
    }
  }

  function handleResetChartFilters() {
    setChartYear(defYear);
    setChartMonth(defMonth);
    setChartDay(defDay);
    setChartPositionId("all");
    setActiveBarIdx(null);
    setActivePieKey(null);
  }

  const isDefaultChartFilter =
    chartYear === defYear &&
    chartMonth === defMonth &&
    chartDay === defDay &&
    chartPositionId === "all";

  // Sumber data Grafik Batang (memakai chartData jika ada, fallback ke weeklyTrend)
  const barsSource: ChartBarItem[] =
    chartData?.bars ??
    weeklyTrend.map((d) => ({
      key: d.dateStr,
      label: d.dayLabel,
      subLabel: d.shortDate,
      tooltipTitle: `${d.dayLabel}, ${d.shortDate}`,
      isHighlight: d.dateStr === data.todayDate,
      hadir: d.hadir,
      terlambat: d.terlambat,
      izin: d.izin,
      libur: d.libur,
      alpha: d.alpha,
    }));

  const maxBarTotal = Math.max(
    1,
    ...barsSource.map(
      (d) => d.hadir + d.terlambat + d.izin + d.libur + d.alpha
    )
  );
  const highlightedIdx = barsSource.findIndex((b) => b.isHighlight);
  const selectedBarIndex =
    activeBarIdx !== null && barsSource[activeBarIdx]
      ? activeBarIdx
      : highlightedIdx !== -1
        ? highlightedIdx
        : barsSource.length > 0
          ? barsSource.length - 1
          : null;
  const selectedBarDay =
    selectedBarIndex !== null ? barsSource[selectedBarIndex] : null;
  const avgDailyPresent =
    barsSource.length > 0
      ? (
          barsSource.reduce((acc, d) => acc + d.hadir + d.terlambat, 0) /
          barsSource.length
        ).toFixed(1)
      : "0";

  // Sumber data Grafik Pie / Donut sesuai filter
  const pieSource = chartData?.pie ?? {
    hadir: stats.hadir,
    terlambat: stats.terlambat,
    izin: stats.izin,
    libur: stats.libur ?? 0,
    alpha: stats.alpha ?? 0,
    belumAbsen: stats.belumAbsen,
  };
  const showBelumAbsenSlice = chartData ? chartData.isSingleDay : true;
  const pieCenterRate = chartData?.attendanceRateScoped ?? attendanceRate;
  const pieItems = [
    {
      key: "hadir",
      label: "Hadir Tepat Waktu",
      value: pieSource.hadir,
      color: "#10b981",
      dotClass: "bg-emerald-500",
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    {
      key: "terlambat",
      label: "Terlambat",
      value: pieSource.terlambat,
      color: "#f59e0b",
      dotClass: "bg-amber-500",
      badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    },
    {
      key: "izin",
      label: "Izin / Sakit / Cuti",
      value: pieSource.izin,
      color: "#0ea5e9",
      dotClass: "bg-sky-500",
      badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    },
    {
      key: "libur",
      label: "Libur",
      value: pieSource.libur,
      color: "#fb7185",
      dotClass: "bg-rose-400",
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    },
    {
      key: "alpha",
      label: "Alpha",
      value: pieSource.alpha,
      color: "#64748b",
      dotClass: "bg-slate-500",
      badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    },
    ...(showBelumAbsenSlice
      ? [
          {
            key: "belumAbsen",
            label: "Belum Absen",
            value: pieSource.belumAbsen,
            color: "#cbd5e1",
            dotClass: "bg-slate-300",
            badgeClass: "bg-slate-50 text-slate-600 border-slate-200",
          },
        ]
      : []),
  ];
  const pieTotal = pieItems.reduce((acc, item) => acc + item.value, 0);
  const donutRadius = 64;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let runningOffset = 0;
  const donutSegments = pieItems.map((item) => {
    const fraction = pieTotal > 0 ? item.value / pieTotal : 0;
    const length = fraction * donutCircumference;
    const seg = {
      ...item,
      pct: pieTotal > 0 ? Math.round(fraction * 100) : 0,
      dashArray: `${length} ${donutCircumference}`,
      dashOffset: -runningOffset,
    };
    runningOffset += length;
    return seg;
  });
  const activePieItem =
    donutSegments.find((s) => s.key === activePieKey) ?? null;

  const filteredAbsent = absentToday.filter((emp) => {
    const q = absentQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      emp.name.toLowerCase().includes(q) ||
      emp.nik.toLowerCase().includes(q) ||
      emp.position.toLowerCase().includes(q)
    );
  });

  const isEksekutif = data.viewerRole === "EKSEKUTIF";

  const kpiCards = [
    {
      label: "Total Karyawan",
      sub: "Aktif terdaftar",
      value: stats.totalEmployees,
      icon: Users,
      iconStyle: "bg-[#e6f7fa] text-[#007c92] border-[#bfeaf2]",
      href: isEksekutif ? "/admin/absensi" : "/admin/karyawan",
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
      sub: isEksekutif ? "Perlu tinjauan" : "Perlu tinjauan admin",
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

      {/* Filter Grafik Analitik (Tahun, Bulan, Tanggal, Jabatan) */}
      <section className="space-y-4">
        <div
          style={{ animationDelay: "120ms" }}
          className="animate-admin-up relative z-30 bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-4 lg:p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4"
        >
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-10 h-10 rounded-2xl bg-[#e6f7fa] text-[#007c92] border border-[#bfeaf2] flex items-center justify-center shrink-0">
              <Filter className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#0f2a33]">
                Filter Grafik Kehadiran
              </h2>
              <p className="text-[11px] text-[#567079]">
                Atur tahun, bulan, tanggal, atau jabatan untuk analisis grafik
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:flex lg:flex-wrap items-end gap-2.5 flex-1 lg:justify-end">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#567079] mb-1">
                Tahun
              </label>
              <select
                value={chartYear}
                onChange={(e) => handleYearSelect(e.target.value)}
                className="w-full lg:w-28 rounded-xl border border-[#bfeaf2] bg-[#f4fafc] px-3 py-2 text-xs font-bold text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#567079] mb-1">
                Bulan
              </label>
              <select
                value={chartMonth}
                onChange={(e) => handleMonthSelect(e.target.value)}
                className="w-full lg:w-36 rounded-xl border border-[#bfeaf2] bg-[#f4fafc] px-3 py-2 text-xs font-bold text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
              >
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#567079] mb-1">
                Tanggal
              </label>
              <AdminCalendarPicker
                year={chartYear}
                month={chartMonth}
                day={chartDay}
                todayStr={todayDefault}
                onSelectDate={(nextY, nextM, nextD) => {
                  setChartYear(nextY);
                  setChartMonth(nextM);
                  setChartDay(nextD);
                  setActiveBarIdx(null);
                }}
                onSelectAllDaysInMonth={() => {
                  if (chartMonth === "all") {
                    setChartMonth(defMonth);
                  }
                  setChartDay("all");
                  setActiveBarIdx(null);
                }}
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#567079] mb-1">
                Jabatan
              </label>
              <select
                value={chartPositionId}
                onChange={(e) => setChartPositionId(e.target.value)}
                className="w-full lg:w-44 rounded-xl border border-[#bfeaf2] bg-[#f4fafc] px-3 py-2 text-xs font-bold text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
              >
                <option value="all">Semua Jabatan</option>
                {positionOptions.map((pos) => (
                  <option key={pos.id} value={String(pos.id)}>
                    {pos.name}
                  </option>
                ))}
              </select>
            </div>

            {!isDefaultChartFilter && (
              <button
                type="button"
                onClick={handleResetChartFilters}
                className="col-span-2 sm:col-span-4 lg:col-span-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#e6f7fa] hover:bg-[#d5f2f7] text-[#006b7f] border border-[#bfeaf2] text-xs font-extrabold transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Hari Ini
              </button>
            )}
          </div>
        </div>

        {/* Grafik Analitik: Batang & Pie/Donut */}
        <div
          className={`grid grid-cols-1 xl:grid-cols-12 gap-5 transition-opacity ${
            chartRefreshing ? "opacity-65" : "opacity-100"
          }`}
        >
          {/* Grafik Batang */}
          <div
            style={{ animationDelay: "140ms" }}
            className="animate-admin-up xl:col-span-7 bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-5 lg:p-6 flex flex-col justify-between gap-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#e6f7fa] text-[#007c92] border border-[#bfeaf2] flex items-center justify-center shrink-0">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-[#0f2a33]">
                    {chartData?.barTitle || "Tren Kehadiran 7 Hari Terakhir"}
                  </h2>
                  <p className="text-xs text-[#567079]">
                    {chartData?.barSubtitle ||
                      "Rekap harian status Hadir, Terlambat, Izin/Cuti, Libur & Alpha (WIB)"}
                  </p>
                </div>
              </div>

              <div className="text-right bg-[#f4fafc] border border-[#d4ecf2] rounded-2xl px-3.5 py-2 shrink-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#567079]">
                  {chartData?.mode === "MONTHLY_YEAR"
                    ? "Rata-Rata / Bulan"
                    : chartData?.mode === "WEEKLY_MONTH"
                      ? "Rata-Rata / Pekan"
                      : "Rata-Rata Masuk"}
                </p>
                <p className="text-sm font-extrabold text-[#007c92] tabular-nums">
                  {avgDailyPresent}{" "}
                  <span className="text-[11px]">
                    {chartData?.mode === "DAILY_7" ? "orang/hari" : "catatan"}
                  </span>
                </p>
              </div>
            </div>

            {/* Detail Bar Terpilih */}
            {selectedBarDay && (
              <div className="rounded-2xl bg-[#f4fafc] border border-[#d4ecf2] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-extrabold text-[#0f2a33]">
                  {selectedBarDay.tooltipTitle}
                  {selectedBarDay.key === data.todayDate && (
                    <span className="ml-1.5 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#007c92] text-white">
                      Hari Ini
                    </span>
                  )}
                </span>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
                    Hadir: {selectedBarDay.hadir}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 tabular-nums">
                    Telat: {selectedBarDay.terlambat}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 tabular-nums">
                    Izin: {selectedBarDay.izin}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 tabular-nums">
                    Libur: {selectedBarDay.libur}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 tabular-nums">
                    Alpha: {selectedBarDay.alpha}
                  </span>
                </div>
              </div>
            )}

            {/* Area Grafik Batang */}
            <div className="relative pt-2">
              <div className="relative h-52 flex items-end gap-1.5 sm:gap-2.5 pl-8">
                <div className="absolute inset-0 left-8 flex flex-col justify-between pointer-events-none">
                  {[maxBarTotal, Math.round(maxBarTotal / 2), 0].map(
                    (tick, idx) => (
                      <div
                        key={`${tick}-${idx}`}
                        className="relative flex items-center w-full border-t border-dashed border-[#dceff4]"
                      >
                        <span className="absolute -left-8 text-[10px] font-mono font-semibold text-[#567079] tabular-nums">
                          {tick}
                        </span>
                      </div>
                    )
                  )}
                </div>

                {barsSource.map((bar, idx) => {
                  const totalBar =
                    bar.hadir +
                    bar.terlambat +
                    bar.izin +
                    bar.libur +
                    bar.alpha;
                  const totalPresent = bar.hadir + bar.terlambat;
                  const isSelected = selectedBarIndex === idx;
                  const barHeightPct = Math.min(
                    100,
                    Math.round((totalBar / maxBarTotal) * 100)
                  );

                  const segPct = (val: number) =>
                    totalBar > 0 ? (val / totalBar) * 100 : 0;

                  return (
                    <button
                      key={bar.key}
                      type="button"
                      onMouseEnter={() => setActiveBarIdx(idx)}
                      onFocus={() => setActiveBarIdx(idx)}
                      onClick={() => setActiveBarIdx(idx)}
                      className={`relative z-10 flex-1 min-w-0 h-full flex flex-col items-center justify-end group rounded-2xl px-0.5 pt-5 pb-1 transition-colors ${
                        isSelected ? "bg-[#eef8fb]" : "hover:bg-[#f4fafc]"
                      }`}
                    >
                      <span
                        className={`text-[10px] font-extrabold tabular-nums mb-1 ${
                          isSelected ? "text-[#007c92]" : "text-[#567079]"
                        }`}
                      >
                        {totalPresent}
                      </span>

                      <div className="w-full max-w-[36px] flex-1 flex items-end justify-center">
                        <div
                          style={{
                            height: `${totalBar > 0 ? Math.max(8, barHeightPct) : 3}%`,
                          }}
                          className={`w-full rounded-t-xl overflow-hidden flex flex-col-reverse transition-all duration-500 ${
                            totalBar === 0
                              ? "bg-slate-200"
                              : isSelected
                                ? "ring-2 ring-[#007c92]/35"
                                : ""
                          }`}
                        >
                          {bar.hadir > 0 && (
                            <div
                              style={{ height: `${segPct(bar.hadir)}%` }}
                              className="w-full bg-emerald-500"
                            />
                          )}
                          {bar.terlambat > 0 && (
                            <div
                              style={{ height: `${segPct(bar.terlambat)}%` }}
                              className="w-full bg-amber-400"
                            />
                          )}
                          {bar.izin > 0 && (
                            <div
                              style={{ height: `${segPct(bar.izin)}%` }}
                              className="w-full bg-sky-400"
                            />
                          )}
                          {bar.libur > 0 && (
                            <div
                              style={{ height: `${segPct(bar.libur)}%` }}
                              className="w-full bg-rose-400"
                            />
                          )}
                          {bar.alpha > 0 && (
                            <div
                              style={{ height: `${segPct(bar.alpha)}%` }}
                              className="w-full bg-slate-500"
                            />
                          )}
                        </div>
                      </div>

                      <div className="mt-2 text-center leading-tight w-full">
                        <p
                          className={`text-[10px] sm:text-[11px] font-extrabold truncate ${
                            bar.isHighlight || isSelected
                              ? "text-[#007c92]"
                              : "text-[#0f2a33]"
                          }`}
                        >
                          {bar.label}
                        </p>
                        <p className="text-[9px] sm:text-[10px] font-mono text-[#567079] truncate">
                          {bar.subLabel}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Legenda Grafik Batang */}
            <div className="pt-2 border-t border-[#eef6f8] flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#567079]">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                  Hadir
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
                  Terlambat
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-sky-400" />
                  Izin/Cuti
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-rose-400" />
                  Libur
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-slate-500" />
                  Alpha
                </span>
              </div>
              <span className="text-[10px] text-[#567079]">
                Angka di atas batang = total masuk (Hadir + Telat)
              </span>
            </div>
          </div>

          {/* Grafik Pie / Donut */}
          <div
            style={{ animationDelay: "180ms" }}
            className="animate-admin-up xl:col-span-5 bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-5 lg:p-6 flex flex-col justify-between gap-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#e6f7fa] text-[#007c92] border border-[#bfeaf2] flex items-center justify-center shrink-0">
                  <PieChart className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-[#0f2a33]">
                    {chartData?.pieTitle || "Komposisi Status Hari Ini"}
                  </h2>
                  <p className="text-xs text-[#567079]">
                    {chartData?.pieSubtitle ||
                      `Proporsi seluruh ${stats.totalEmployees} personel aktif`}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row xl:flex-col 2xl:flex-row items-center gap-5">
              {/* SVG Pie / Donut Chart */}
              <div className="relative w-[176px] h-[176px] shrink-0 flex items-center justify-center">
                <svg
                  viewBox="0 0 180 180"
                  className="w-full h-full -rotate-90"
                  aria-label="Grafik Pie Status Kehadiran"
                >
                  <circle
                    cx="90"
                    cy="90"
                    r={donutRadius}
                    fill="none"
                    stroke="#eef6f8"
                    strokeWidth="26"
                  />
                  {pieTotal > 0 &&
                    donutSegments.map((seg) => {
                      if (seg.value <= 0) return null;
                      const isFocused = activePieKey === seg.key;
                      const isDimmed =
                        activePieKey !== null && activePieKey !== seg.key;
                      return (
                        <circle
                          key={seg.key}
                          cx="90"
                          cy="90"
                          r={donutRadius}
                          fill="none"
                          stroke={seg.color}
                          strokeWidth={isFocused ? 31 : 26}
                          strokeDasharray={seg.dashArray}
                          strokeDashoffset={seg.dashOffset}
                          opacity={isDimmed ? 0.35 : 1}
                          className="cursor-pointer transition-all duration-300"
                          onMouseEnter={() => setActivePieKey(seg.key)}
                          onMouseLeave={() => setActivePieKey(null)}
                        />
                      );
                    })}
                </svg>

                {/* Center Readout */}
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                  <span className="text-2xl font-extrabold text-[#0f2a33] tabular-nums leading-none">
                    {activePieItem
                      ? `${activePieItem.pct}%`
                      : `${pieCenterRate}%`}
                  </span>
                  <span className="text-[10px] font-bold text-[#567079] mt-1 leading-tight max-w-[92px] truncate">
                    {activePieItem ? activePieItem.label : "Tingkat Hadir"}
                  </span>
                  {activePieItem && (
                    <span className="text-[10px] font-extrabold text-[#007c92] mt-0.5 tabular-nums">
                      {activePieItem.value}{" "}
                      {showBelumAbsenSlice ? "org" : "catatan"}
                    </span>
                  )}
                </div>
              </div>

              {/* Rincian Legend Pie Chart */}
              <div className="flex-1 w-full space-y-1.5">
                {donutSegments.map((seg) => {
                  const isFocused = activePieKey === seg.key;
                  return (
                    <div
                      key={seg.key}
                      onMouseEnter={() => setActivePieKey(seg.key)}
                      onMouseLeave={() => setActivePieKey(null)}
                      className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border text-xs transition cursor-pointer ${
                        isFocused
                          ? "bg-[#f4fafc] border-[#7dd3e1]"
                          : "bg-white border-transparent hover:bg-[#f4fafc]"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${seg.dotClass}`}
                        />
                        <span className="font-semibold text-[#0f2a33] truncate">
                          {seg.label}
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5 shrink-0 tabular-nums">
                        <strong className="font-extrabold text-[#0f2a33]">
                          {seg.value}
                        </strong>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${seg.badgeClass}`}
                        >
                          {seg.pct}%
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-[#eef6f8] flex items-center justify-between text-[11px] text-[#567079]">
              <span>Arahkan kursor ke segmen untuk melihat detail</span>
              <Link
                href="/admin/laporan"
                className="font-bold text-[#007c92] hover:underline inline-flex items-center gap-1"
              >
                Rekap Bulanan
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>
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