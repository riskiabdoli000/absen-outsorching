"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  FileClock,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Search,
  UserX,
} from "lucide-react";
import { formatDuration, getWibDateString } from "@/lib/time";
import { getAvatarImage } from "@/lib/avatar";
import AdminCalendarPicker from "@/components/AdminCalendarPicker";

interface ReportRow {
  userId: number;
  nik: string;
  name: string;
  gender?: "LAKI_LAKI" | "PEREMPUAN" | null;
  avatarUrl?: string | null;
  companyName: string;
  position: string;
  site: string;
  shift: string;
  hadir: number;
  terlambat: number;
  totalMasuk: number;
  izin: number;
  sakit: number;
  cuti: number;
  libur: number;
  alpha: number;
  totalWorkMinutes: number;
}

interface SelectOption {
  id: number;
  name: string;
}

function formatMonthTitle(monthStr: string): string {
  const [y, m] = monthStr.split("-").map(Number);
  if (!y || !m) return monthStr;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("id-ID", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  });
}

function formatDayTitle(monthStr: string, dayStr: string): string {
  const [y, m] = monthStr.split("-").map(Number);
  const d = Number(dayStr);
  if (!y || !m || !d) return formatMonthTitle(monthStr);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("id-ID", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function AdminLaporanPage() {
  const todayStr = getWibDateString(new Date());
  const [month, setMonth] = useState(() => todayStr.slice(0, 7));
  const [day, setDay] = useState("all");
  const [positionId, setPositionId] = useState("all");
  const [siteId, setSiteId] = useState("all");
  const [search, setSearch] = useState("");
  const [positions, setPositions] = useState<SelectOption[]>([]);
  const [sites, setSites] = useState<SelectOption[]>([]);
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<
    "excel" | "pdf" | null
  >(null);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/positions").then((r) => r.json()),
      fetch("/api/admin/sites").then((r) => r.json()),
    ]).then(([posJson, siteJson]) => {
      if (posJson.positions) setPositions(posJson.positions);
      if (siteJson.sites) setSites(siteJson.sites);
    });
  }, []);

  const loadReport = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      try {
        const qs = new URLSearchParams({ month, day, positionId, siteId });
        const res = await fetch(`/api/admin/reports?${qs.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (json.rows) setRows(json.rows);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [month, day, positionId, siteId]
  );

  useEffect(() => {
    loadReport(false);
  }, [loadReport]);

  const filteredRows = rows.filter((r) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.name.toLowerCase().includes(q) ||
      r.nik.toLowerCase().includes(q) ||
      r.position.toLowerCase().includes(q)
    );
  });

  const totals = filteredRows.reduce(
    (acc, r) => {
      acc.hadir += r.hadir;
      acc.terlambat += r.terlambat;
      acc.totalMasuk += r.totalMasuk;
      acc.izin += r.izin;
      acc.sakit += r.sakit;
      acc.cuti += r.cuti;
      acc.libur += r.libur;
      acc.alpha += r.alpha;
      acc.totalWorkMinutes += r.totalWorkMinutes;
      return acc;
    },
    {
      hadir: 0,
      terlambat: 0,
      totalMasuk: 0,
      izin: 0,
      sakit: 0,
      cuti: 0,
      libur: 0,
      alpha: 0,
      totalWorkMinutes: 0,
    }
  );

  async function handleExport(format: "excel" | "pdf") {
    setExportingFormat(format);
    setExportError(null);
    try {
      const qs = new URLSearchParams({
        format,
        month,
        day,
        positionId,
        siteId,
      });
      if (search.trim()) qs.set("search", search.trim());

      const res = await fetch(`/api/admin/reports/export?${qs.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || "Gagal mengekspor laporan.");
      }
      const blob = await res.blob();
      const ext = format === "pdf" ? "pdf" : "xlsx";
      const periodSlug = day !== "all" ? `${month}-${day}` : month;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Laporan-Absensi-BBPOM-Palembang-${periodSlug}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Gagal mengunduh file laporan."
      );
    } finally {
      setExportingFormat(null);
    }
  }

  return (
    <div className="space-y-6 pb-6">
      {/* Hero Summary Banner */}
      <section className="animate-admin-up relative rounded-[1.75rem] bg-[#007c92] border border-[#00687a] text-white overflow-hidden shadow-md p-6 lg:p-7">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#00687a] border border-white/20 px-3 py-1 rounded-full text-cyan-50">
              <BarChart3 className="w-3.5 h-3.5" />
              Rekapitulasi Kehadiran &amp; Payroll
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight">
              Laporan Rekap Bulanan
            </h1>
            <p className="text-xs sm:text-sm text-cyan-50/90 leading-relaxed">
              Rekapitulasi kehadiran, keterlambatan, izin/cuti, serta akumulasi
              jam kerja periode{" "}
              <span className="font-bold text-white">
                {day !== "all"
                  ? formatDayTitle(month, day)
                  : formatMonthTitle(month)}
              </span>
              .
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleExport("excel")}
                disabled={exportingFormat !== null}
                className="inline-flex items-center gap-1.5 px-4.5 py-2.5 rounded-full bg-white hover:bg-[#e6f7fa] active:scale-[0.98] text-[#006b7f] text-xs font-extrabold shadow-xs transition disabled:opacity-60"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                {exportingFormat === "excel"
                  ? "Menyiapkan Excel..."
                  : "Unduh Excel (.xlsx)"}
              </button>
              <button
                type="button"
                onClick={() => handleExport("pdf")}
                disabled={exportingFormat !== null}
                className="inline-flex items-center gap-1.5 px-4.5 py-2.5 rounded-full bg-[#00687a] hover:bg-[#005868] border border-white/25 active:scale-[0.98] text-white text-xs font-extrabold shadow-xs transition disabled:opacity-60"
              >
                <FileText className="w-4 h-4 text-rose-200" />
                {exportingFormat === "pdf"
                  ? "Menyiapkan PDF..."
                  : "Unduh PDF (.pdf)"}
              </button>
              <button
                type="button"
                onClick={() => loadReport(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-[#0b2830]/35 hover:bg-[#0b2830]/50 border border-white/20 text-white text-xs font-semibold transition disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                {refreshing ? "Menghitung..." : "Segarkan"}
              </button>
            </div>
            {exportError && (
              <p className="text-xs font-semibold text-rose-200 bg-rose-950/40 border border-rose-300/30 rounded-xl px-3 py-2 inline-block">
                {exportError}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[100px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Karyawan
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {filteredRows.length}
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[100px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Total Masuk
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {totals.totalMasuk}
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[106px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Total Jam Kerja
              </p>
              <p className="text-xl font-extrabold mt-1 tabular-nums">
                {totals.totalWorkMinutes > 0
                  ? formatDuration(totals.totalWorkMinutes)
                  : "0j 0m"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section
        style={{ animationDelay: "70ms" }}
        className="animate-admin-up relative z-20 bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
      >
        <div>
          <label className="block text-[11px] font-bold text-[#0f2a33] mb-1.5">
            Periode Bulan
          </label>
          <input
            type="month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setDay("all");
            }}
            className="w-full rounded-2xl border border-[#bfeaf2] bg-white/85 px-3.5 py-2 text-xs font-semibold text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-[#0f2a33] mb-1.5">
            Filter Tanggal
          </label>
          <AdminCalendarPicker
            year={month.slice(0, 4)}
            month={month.slice(5, 7)}
            day={day}
            todayStr={todayStr}
            fullWidth
            align="left"
            onSelectDate={(selectedYear, selectedMonth, selectedDay) => {
              setMonth(`${selectedYear}-${selectedMonth}`);
              setDay(selectedDay);
            }}
            onSelectAllDaysInMonth={() => setDay("all")}
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-[#0f2a33] mb-1.5">
            Filter Jabatan
          </label>
          <select
            value={positionId}
            onChange={(e) => setPositionId(e.target.value)}
            className="w-full rounded-2xl border border-[#bfeaf2] bg-white/85 px-3.5 py-2 text-xs font-semibold text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
          >
            <option value="all">Semua Jabatan</option>
            {positions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-[#0f2a33] mb-1.5">
            Filter Lokasi Site
          </label>
          <select
            value={siteId}
            onChange={(e) => setSiteId(e.target.value)}
            className="w-full rounded-2xl border border-[#bfeaf2] bg-white/85 px-3.5 py-2 text-xs font-semibold text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
          >
            <option value="all">Semua Lokasi</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-[#0f2a33] mb-1.5">
            Cari Nama / NIK
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#008fa6] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ketik nama atau NIK..."
              className="w-full pl-8 pr-3 py-2 rounded-2xl border border-[#bfeaf2] bg-white/85 text-xs text-[#0f2a33] placeholder:text-[#567079]/65 focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
            />
          </div>
        </div>
      </section>

      {/* Summary KPI Mini Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Total Tepat Waktu",
            value: totals.hadir,
            icon: CheckCircle2,
            iconClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
          },
          {
            label: "Total Terlambat",
            value: totals.terlambat,
            icon: Clock,
            iconClass: "bg-amber-50 text-amber-700 border-amber-200",
          },
          {
            label: "Izin / Sakit / Cuti",
            value: totals.izin + totals.sakit + totals.cuti,
            icon: FileClock,
            iconClass: "bg-sky-50 text-sky-700 border-sky-200",
          },
          {
            label: "Total Alpha",
            value: totals.alpha,
            icon: UserX,
            iconClass: "bg-rose-50 text-rose-700 border-rose-200",
          },
        ].map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              style={{ animationDelay: `${110 + idx * 55}ms` }}
              className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-2xl p-4 flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-[11px] font-semibold text-[#567079]">
                  {card.label}
                </p>
                <p className="text-2xl font-extrabold text-[#0f2a33] mt-0.5 tabular-nums">
                  {card.value}
                </p>
              </div>
              <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${card.iconClass}`}
              >
                <Icon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </section>

      {/* Table Card */}
      <section
        style={{ animationDelay: "180ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#e4f2f6] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#0f2a33]">
              Rincian Kehadiran &mdash;{" "}
              {day !== "all"
                ? formatDayTitle(month, day)
                : formatMonthTitle(month)}
            </h2>
            <p className="text-[11px] text-[#567079]">
              {day !== "all"
                ? "Rekapitulasi kehadiran khusus pada tanggal terpilih"
                : "Akumulasi kehadiran bulanan seluruh karyawan aktif sesuai filter"}
            </p>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]">
            {filteredRows.length} Karyawan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#eef8fb] text-[#0f2a33] text-[11px] uppercase tracking-wider">
              <tr>
                <th className="text-left px-5 py-3.5 font-bold">Karyawan</th>
                <th className="text-left px-4 py-3.5 font-bold">
                  Jabatan &amp; Shift
                </th>
                <th className="text-center px-3 py-3.5 font-bold">Hadir</th>
                <th className="text-center px-3 py-3.5 font-bold">Terlambat</th>
                <th className="text-center px-3 py-3.5 font-bold">
                  Total Masuk
                </th>
                <th className="text-center px-3 py-3.5 font-bold">Izin</th>
                <th className="text-center px-3 py-3.5 font-bold">Sakit</th>
                <th className="text-center px-3 py-3.5 font-bold">Cuti</th>
                <th className="text-center px-3 py-3.5 font-bold">Libur</th>
                <th className="text-center px-3 py-3.5 font-bold">Alpha</th>
                <th className="text-right px-5 py-3.5 font-bold">Jam Kerja</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef6f8]">
              {loading ? (
                <tr>
                  <td colSpan={11} className="p-10 text-center text-[#567079]">
                    Menghitung rekap bulanan...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-10 text-center text-[#567079]">
                    Tidak ada data karyawan untuk periode ini.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => {
                  const avatarSrc = getAvatarImage(
                    r.position,
                    r.gender,
                    r.avatarUrl
                  );
                  const isSecurity = r.position
                    .toLowerCase()
                    .includes("security");

                  return (
                    <tr
                      key={r.userId}
                      className="hover:bg-[#f4fafc] transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3 min-w-[190px]">
                          <div className="w-9 h-9 rounded-xl bg-white border border-[#bfeaf2] overflow-hidden shrink-0">
                            <img
                              src={avatarSrc}
                              alt={r.name}
                              className="w-full h-full object-cover object-top"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-extrabold text-[#0f2a33] truncate">
                              {r.name}
                            </p>
                            <p className="text-[11px] font-mono text-[#567079]">
                              {r.nik}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-bold text-[#007c92]">{r.position}</p>
                        <p className="text-[11px] text-[#567079]">
                          {isSecurity
                            ? "Rolling Shift (Pagi / Malam)"
                            : r.shift}
                        </p>
                      </td>

                      <td className="px-3 py-3.5 text-center font-bold text-emerald-700 tabular-nums">
                        {r.hadir}
                      </td>
                      <td className="px-3 py-3.5 text-center font-bold text-amber-700 tabular-nums">
                        {r.terlambat}
                      </td>
                      <td className="px-3 py-3.5 text-center tabular-nums">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2] font-extrabold">
                          {r.totalMasuk}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 text-center text-sky-700 font-bold tabular-nums">
                        {r.izin}
                      </td>
                      <td className="px-3 py-3.5 text-center text-rose-700 font-bold tabular-nums">
                        {r.sakit}
                      </td>
                      <td className="px-3 py-3.5 text-center text-indigo-700 font-bold tabular-nums">
                        {r.cuti}
                      </td>
                      <td className="px-3 py-3.5 text-center text-rose-700 font-bold tabular-nums">
                        {r.libur}
                      </td>
                      <td className="px-3 py-3.5 text-center text-[#567079] font-semibold tabular-nums">
                        {r.alpha}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-extrabold text-[#0f2a33] whitespace-nowrap">
                        {formatDuration(r.totalWorkMinutes)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {!loading && filteredRows.length > 0 && (
              <tfoot className="bg-[#eef8fb] border-t border-[#d4ecf2] text-[#0f2a33] font-extrabold">
                <tr>
                  <td colSpan={2} className="px-5 py-3.5 text-xs uppercase">
                    Total Keseluruhan ({filteredRows.length} Karyawan)
                  </td>
                  <td className="px-3 py-3.5 text-center text-emerald-700 tabular-nums">
                    {totals.hadir}
                  </td>
                  <td className="px-3 py-3.5 text-center text-amber-700 tabular-nums">
                    {totals.terlambat}
                  </td>
                  <td className="px-3 py-3.5 text-center text-[#006b7f] tabular-nums">
                    {totals.totalMasuk}
                  </td>
                  <td className="px-3 py-3.5 text-center text-sky-700 tabular-nums">
                    {totals.izin}
                  </td>
                  <td className="px-3 py-3.5 text-center text-rose-700 tabular-nums">
                    {totals.sakit}
                  </td>
                  <td className="px-3 py-3.5 text-center text-indigo-700 tabular-nums">
                    {totals.cuti}
                  </td>
                  <td className="px-3 py-3.5 text-center text-rose-700 tabular-nums">
                    {totals.libur}
                  </td>
                  <td className="px-3 py-3.5 text-center text-[#567079] tabular-nums">
                    {totals.alpha}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-[#007c92] whitespace-nowrap">
                    {totals.totalWorkMinutes > 0
                      ? formatDuration(totals.totalWorkMinutes)
                      : "0j 0m"}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
    </div>
  );
}