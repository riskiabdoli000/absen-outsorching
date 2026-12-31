"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Camera,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  Trash2,
  UserX,
  X,
  ZoomIn,
} from "lucide-react";
import {
  calculateWorkMinutes,
  formatDateId,
  formatDuration,
  formatTimeWib,
  getWibDateString,
} from "@/lib/time";

interface AttendanceRow {
  id: number;
  date: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  checkInLat: number | null;
  checkInLng: number | null;
  checkOutLat: number | null;
  checkOutLng: number | null;
  checkInDistance: number | null;
  checkOutDistance: number | null;
  isOutsideRadius: boolean;
  isWfh?: boolean;
  checkInPhoto: string | null;
  checkOutPhoto: string | null;
  checkInDeviceName?: string | null;
  checkOutDeviceName?: string | null;
  isDeviceMismatch?: boolean;
  deviceMismatchNote?: string | null;
  deviceOwner?: {
    id: number;
    nik: string;
    name: string;
  } | null;
  status: string;
  notes: string | null;
  isManualCorrection: boolean;
  allowOutsideCheckOut?: boolean;
  dinasStage?: string;
  midCheckOutTime?: string | null;
  midCheckOutLat?: number | null;
  midCheckOutLng?: number | null;
  midCheckOutDistance?: number | null;
  midCheckOutPhoto?: string | null;
  midCheckOutNotes?: string | null;
  dinasCheckInTime?: string | null;
  dinasCheckInLat?: number | null;
  dinasCheckInLng?: number | null;
  dinasCheckInDistance?: number | null;
  dinasCheckInPhoto?: string | null;
  dinasCheckInNotes?: string | null;
  user: {
    id: number;
    nik: string;
    name: string;
    position: { id: number; name: string } | null;
  };
  site: { id: number; name: string };
  shift: { id: number; name: string } | null;
}

interface OptionItem {
  id: number;
  name: string;
}

const PAGE_SIZE = 18;

function getPageNumbers(current: number, total: number): Array<number | "..."> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | "..."> = [1];
  if (current > 3) pages.push("...");
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p++) pages.push(p);
  if (current < total - 2) pages.push("...");
  pages.push(total);
  return pages;
}

export default function AdminAbsensiPage() {
  const today = getWibDateString(new Date());
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [positionId, setPositionId] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [overnightCarryOvers, setOvernightCarryOvers] = useState<
    AttendanceRow[]
  >([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState({
    total: 0,
    hadir: 0,
    terlambat: 0,
    dinas: 0,
    deviceMismatch: 0,
  });
  const [positions, setPositions] = useState<OptionItem[]>([]);
  const [employees, setEmployees] = useState<
    Array<{ id: number; name: string; nik: string }>
  >([]);
  const [viewerRole, setViewerRole] = useState<"ADMIN" | "EKSEKUTIF" | null>(
    null
  );
  const isEksekutif = viewerRole === "EKSEKUTIF";
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<
    "excel" | "pdf" | null
  >(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AttendanceRow | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    src: string;
    title: string;
    subtitle: string;
  } | null>(null);

  // Modal manual attendance
  const [showManual, setShowManual] = useState(false);
  const [mUserId, setMUserId] = useState("");
  const [mDate, setMDate] = useState(today);
  const [mStatus, setMStatus] = useState("HADIR");
  const [mCheckIn, setMCheckIn] = useState("07:30");
  const [mCheckOut, setMCheckOut] = useState("16:30");
  const [mNotes, setMNotes] = useState("");
  const [savingManual, setSavingManual] = useState(false);
  const [manualError, setManualError] = useState<string | null>(null);

  // Info kandidat ALPHA pada filter Status = ALPHA (mis. shift hari ini belum selesai)
  const [markingAlpha, setMarkingAlpha] = useState(false);
  const [alphaBannerMsg, setAlphaBannerMsg] = useState<string | null>(null);
  const [alphaPreview, setAlphaPreview] = useState<{
    skippedHolidayCount: number;
    candidates: Array<{
      userId: number;
      nik: string;
      name: string;
      positionName: string;
      dateStr: string;
    }>;
  } | null>(null);
  const [deletingAtt, setDeletingAtt] = useState(false);
  const [togglingOutsideId, setTogglingOutsideId] = useState<number | null>(
    null
  );

  const loadData = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      try {
        const qs = new URLSearchParams({
          startDate,
          endDate,
          positionId,
          status: statusFilter,
          search,
          page: String(page),
          limit: String(PAGE_SIZE),
        });
        const res = await fetch(`/api/admin/attendances?${qs.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (json.attendances) setRows(json.attendances);
        setOvernightCarryOvers(
          Array.isArray(json.overnightCarryOvers)
            ? json.overnightCarryOvers
            : []
        );
        if (json.pagination) {
          setTotalCount(json.pagination.totalCount);
          setTotalPages(json.pagination.totalPages);
          if (json.pagination.page !== page) {
            setPage(json.pagination.page);
          }
        }
        if (json.summary) {
          setSummary(json.summary);
        }

        if (statusFilter === "ALPHA" && viewerRole === "ADMIN") {
          const previewQs = new URLSearchParams({
            startDate,
            endDate,
            positionId,
            onlyFinished: "false",
          });
          fetch(`/api/admin/attendances/mark-alpha?${previewQs.toString()}`, {
            cache: "no-store",
          })
            .then((r) => r.json())
            .then((pJson) => {
              if (pJson.candidates) {
                setAlphaPreview({
                  skippedHolidayCount: pJson.skippedHolidayCount ?? 0,
                  candidates: pJson.candidates,
                });
              }
            })
            .catch(() => setAlphaPreview(null));
        } else {
          setAlphaPreview(null);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [startDate, endDate, positionId, statusFilter, search, page, viewerRole]
  );

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/profile", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/admin/positions").then((r) => (r.ok ? r.json() : null)),
    ]).then(([profileJson, posJson]) => {
      const role =
        profileJson?.user?.role === "EKSEKUTIF" ? "EKSEKUTIF" : "ADMIN";
      setViewerRole(role);
      if (posJson?.positions) setPositions(posJson.positions);
      if (role === "ADMIN") {
        fetch("/api/admin/users?status=active")
          .then((r) => (r.ok ? r.json() : null))
          .then((userJson) => {
            if (userJson?.users) setEmployees(userJson.users);
          })
          .catch(() => {});
      }
    });
  }, []);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  async function handleExport(format: "excel" | "pdf") {
    setExportingFormat(format);
    setExportError(null);
    try {
      const qs = new URLSearchParams({
        format,
        startDate,
        endDate,
        positionId,
        status: statusFilter,
      });
      if (search.trim()) qs.set("search", search.trim());

      const res = await fetch(
        `/api/admin/attendances/export?${qs.toString()}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || "Gagal mengekspor data absensi.");
      }

      const blob = await res.blob();
      const ext = format === "pdf" ? "pdf" : "xlsx";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Monitoring-Absensi-BBPOM-Palembang-${startDate}-sd-${endDate}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Gagal mengunduh laporan absensi."
      );
    } finally {
      setExportingFormat(null);
    }
  }

  async function handleSaveManual(e: React.FormEvent) {
    e.preventDefault();
    if (!mUserId) return;
    setSavingManual(true);
    setManualError(null);
    try {
      const isPresentStatus = mStatus === "HADIR" || mStatus === "TERLAMBAT";
      const checkInIso =
        isPresentStatus && mCheckIn ? `${mDate}T${mCheckIn}:00+07:00` : null;

      let checkOutIso: string | null = null;
      if (isPresentStatus && mCheckOut) {
        let outDateStr = mDate;
        // Jika jam pulang lebih awal dari jam masuk (shift malam), tanggal pulang adalah H+1
        if (mCheckIn && mCheckOut < mCheckIn) {
          const base = new Date(`${mDate}T00:00:00Z`);
          base.setUTCDate(base.getUTCDate() + 1);
          outDateStr = base.toISOString().slice(0, 10);
        }
        checkOutIso = `${outDateStr}T${mCheckOut}:00+07:00`;
      }

      const res = await fetch("/api/admin/attendances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: Number(mUserId),
          date: mDate,
          status: mStatus,
          checkInTime: checkInIso,
          checkOutTime: checkOutIso,
          notes: mNotes || "Input manual oleh Admin",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setManualError(json.error || "Gagal menyimpan absensi manual.");
        return;
      }
      setShowManual(false);
      setMNotes("");
      setManualError(null);
      loadData(true);
    } catch {
      setManualError("Koneksi terputus saat menyimpan absensi manual.");
    } finally {
      setSavingManual(false);
    }
  }

  async function handleConfirmMarkAlpha() {
    setMarkingAlpha(true);
    try {
      const res = await fetch("/api/admin/attendances/mark-alpha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate,
          endDate,
          positionId,
          onlyFinishedShifts: false,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setAlphaBannerMsg(json.message || "Rekap ALPHA selesai diproses.");
        setTimeout(() => setAlphaBannerMsg(null), 5000);
        loadData(true);
      }
    } finally {
      setMarkingAlpha(false);
    }
  }

  async function handleDeleteAttendance(attId: number) {
    setDeletingAtt(true);
    try {
      const res = await fetch(`/api/admin/attendances/${attId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setSelected(null);
        loadData(true);
      }
    } finally {
      setDeletingAtt(false);
    }
  }

  async function handleToggleOutsideCheckOut(row: AttendanceRow) {
    const nextValue = !row.allowOutsideCheckOut;
    setTogglingOutsideId(row.id);
    try {
      const res = await fetch(`/api/admin/attendances/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allowOutsideCheckOut: nextValue }),
      });
      if (res.ok) {
        setRows((prev) =>
          prev.map((item) =>
            item.id === row.id
              ? { ...item, allowOutsideCheckOut: nextValue }
              : item
          )
        );
        setSelected((prev) =>
          prev && prev.id === row.id
            ? { ...prev, allowOutsideCheckOut: nextValue }
            : prev
        );
      }
    } finally {
      setTogglingOutsideId(null);
    }
  }

  const startIndex = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(totalCount, page * PAGE_SIZE);
  const pageNumbers = getPageNumbers(page, totalPages);

  return (
    <div className="space-y-6 pb-6">
      {/* Hero Header Banner (Solid Cyan-Teal) */}
      <section className="animate-admin-up relative rounded-[1.75rem] bg-[#007c92] border border-[#00687a] text-white overflow-hidden shadow-md p-6 lg:p-7">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#00687a] border border-white/20 px-3 py-1 rounded-full text-cyan-50">
              <ClipboardCheck className="w-3.5 h-3.5" />
              Log Foto Selfie &amp; Lokasi GPS
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight">
              Monitoring Absensi
            </h1>
            <p className="text-xs sm:text-sm text-cyan-50/90 leading-relaxed">
              {isEksekutif
                ? "Pantau kehadiran, foto bukti check-in/check-out langsung di tabel, koordinat lokasi GPS, serta unduh rekap Excel/PDF."
                : "Pantau kehadiran, foto bukti check-in/check-out langsung di tabel, koordinat lokasi GPS, serta lakukan koreksi manual jika diperlukan."}
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              {!isEksekutif && viewerRole !== null && (
                <button
                  type="button"
                  onClick={() => setShowManual(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white hover:bg-[#e6f7fa] active:scale-[0.98] text-[#006b7f] text-xs font-extrabold shadow-xs transition"
                >
                  <Plus className="w-4 h-4" />
                  Input Manual
                </button>
              )}
              <button
                type="button"
                onClick={() => handleExport("excel")}
                disabled={exportingFormat !== null}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#00687a] hover:bg-[#005868] border border-white/25 text-white text-xs font-bold transition disabled:opacity-60"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
                {exportingFormat === "excel"
                  ? "Menyiapkan Excel..."
                  : "Unduh Excel (.xlsx)"}
              </button>
              <button
                type="button"
                onClick={() => handleExport("pdf")}
                disabled={exportingFormat !== null}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#00687a] hover:bg-[#005868] border border-white/25 text-white text-xs font-bold transition disabled:opacity-60"
              >
                <FileText className="w-4 h-4 text-rose-200" />
                {exportingFormat === "pdf"
                  ? "Menyiapkan PDF..."
                  : "Unduh PDF (.pdf)"}
              </button>
              <button
                type="button"
                onClick={() => loadData(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-[#0b2830]/35 hover:bg-[#0b2830]/50 border border-white/20 text-white text-xs font-semibold transition disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                {refreshing ? "Memuat..." : "Segarkan"}
              </button>
            </div>
            {exportError && (
              <p className="text-xs font-semibold text-rose-200 bg-rose-950/40 border border-rose-300/30 rounded-xl px-3 py-2 inline-block">
                {exportError}
              </p>
            )}
            {alphaBannerMsg && (
              <p className="text-xs font-semibold text-emerald-100 bg-emerald-950/40 border border-emerald-300/35 rounded-xl px-3 py-2 inline-block">
                {alphaBannerMsg}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[96px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Total Data
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {summary.total}
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[96px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Tepat Waktu
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {summary.hadir}
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[96px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Telat / Beda HP
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {summary.terlambat}
                <span className="text-xs font-semibold text-amber-200">
                  /{summary.deviceMismatch ?? 0}
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section
        style={{ animationDelay: "80ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
      >
        <div>
          <label className="block text-[11px] font-bold text-[#0f2a33] mb-1.5">
            Dari Tanggal
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-2xl border border-[#bfeaf2] bg-white/85 px-3 py-2 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-[#0f2a33] mb-1.5">
            Sampai Tanggal
          </label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-2xl border border-[#bfeaf2] bg-white/85 px-3 py-2 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-[#0f2a33] mb-1.5">
            Jabatan
          </label>
          <select
            value={positionId}
            onChange={(e) => {
              setPositionId(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-2xl border border-[#bfeaf2] bg-white/85 px-3 py-2 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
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
            Status
          </label>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-2xl border border-[#bfeaf2] bg-white/85 px-3 py-2 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
          >
            <option value="all">Semua Status</option>
            <option value="HADIR">HADIR</option>
            <option value="TERLAMBAT">TERLAMBAT</option>
            <option value="IZIN">IZIN</option>
            <option value="SAKIT">SAKIT</option>
            <option value="CUTI">CUTI</option>
            <option value="LIBUR">LIBUR</option>
            <option value="ALPHA">ALPHA</option>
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
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Ketik nama/NIK..."
              className="w-full pl-8 pr-3 py-2 rounded-2xl border border-[#bfeaf2] bg-white/85 text-xs text-[#0f2a33] placeholder:text-[#567079]/65 focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
            />
          </div>
        </div>
      </section>

      {/* Table Card with Direct Photo Previews */}
      <section
        style={{ animationDelay: "140ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#e4f2f6] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#0f2a33]">
              Daftar Kehadiran Karyawan
            </h2>
            <p className="text-[11px] text-[#567079]">
              Foto masuk &amp; pulang tampil langsung pada tabel &mdash; klik
              foto untuk memperbesar beserta detail koordinat GPS
            </p>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]">
            {totalCount} Data Ditemukan
          </span>
        </div>

        {statusFilter === "ALPHA" &&
          !isEksekutif &&
          viewerRole === "ADMIN" &&
          !loading &&
          alphaPreview &&
          alphaPreview.candidates.length > 0 && (
            <div className="px-6 py-3 bg-rose-50/75 border-b border-rose-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2.5 text-rose-900">
                <UserX className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    {alphaPreview.candidates.length} catatan belum absen
                    terdeteksi (shift masih berjalan / belum ditutup)
                  </p>
                  <p className="text-[11px] text-rose-700">
                    Status ALPHA otomatis dicatat setelah jam pulang shift
                    berakhir, mengecualikan hari libur nasional &amp; libur
                    rutin jabatan (mis. Sabtu–Minggu Front Office).
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={markingAlpha}
                onClick={handleConfirmMarkAlpha}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-2xs transition disabled:opacity-50 shrink-0"
              >
                <UserX className="w-3.5 h-3.5" />
                {markingAlpha
                  ? "Menyimpan..."
                  : `Tandai ${alphaPreview.candidates.length} Belum Absen ke ALPHA`}
              </button>
            </div>
          )}

        {overnightCarryOvers.length > 0 && (
          <div className="px-6 py-3.5 bg-indigo-50/75 border-b border-indigo-200/80 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-indigo-950 font-extrabold">
                <Clock className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>
                  Lepas Piket Shift Malam ({overnightCarryOvers.length} Personel
                  Pulang Pagi / Lintas Hari di Periode Ini)
                </span>
              </div>
              <span className="text-[11px] text-indigo-700 font-semibold">
                Tercatat pada tanggal masuk sebelumnya agar durasi 12 jam tetap
                utuh
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {overnightCarryOvers.map((co) => (
                <button
                  key={`co-${co.id}`}
                  type="button"
                  onClick={() => setSelected(co)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-white hover:bg-indigo-100/70 border border-indigo-200 text-left transition shadow-2xs"
                >
                  <span className="font-extrabold text-[#0f2a33]">
                    {co.user.name}
                  </span>
                  <span className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
                    Masuk {formatDateId(co.date)} {formatTimeWib(co.checkInTime)}{" "}
                    &rarr;{" "}
                    {co.checkOutTime
                      ? `Pulang ${formatTimeWib(co.checkOutTime)}`
                      : "Belum Pulang"}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#eef8fb] text-[#0f2a33] text-[11px] uppercase tracking-wider">
              <tr>
                <th className="text-left px-4 py-3.5 font-bold">Tanggal</th>
                <th className="text-left px-4 py-3.5 font-bold">Karyawan</th>
                <th className="text-left px-4 py-3.5 font-bold">
                  Jabatan &amp; Shift
                </th>
                <th className="text-center px-3 py-3.5 font-bold">
                  Foto Masuk &amp; Pulang
                </th>
                <th className="text-center px-3 py-3.5 font-bold">Jam Kerja</th>
                <th className="text-center px-3 py-3.5 font-bold">
                  Lokasi / Jarak
                </th>
                <th className="text-center px-3 py-3.5 font-bold">Status</th>
                <th className="text-center px-4 py-3.5 font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef6f8]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-[#567079]">
                    Memuat data absensi...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-[#567079]">
                    {statusFilter === "ALPHA" ? (
                      <div className="space-y-1 max-w-lg mx-auto">
                        <p className="font-bold text-[#0f2a33]">
                          Tidak ada data ALPHA pada rentang tanggal ini.
                        </p>
                        <p className="text-[11px] text-[#567079]">
                          Catatan ALPHA otomatis dibuat setelah jam pulang shift
                          selesai (mengecualikan hari libur nasional &amp; jadwal
                          libur jabatan seperti Sabtu–Minggu Front Office).
                          Coba pilih rentang tanggal sebelumnya untuk melihat
                          riwayat ALPHA.
                        </p>
                      </div>
                    ) : (
                      "Tidak ada data absensi untuk filter yang dipilih."
                    )}
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const durText = formatDuration(
                    calculateWorkMinutes(r.checkInTime, r.checkOutTime)
                  );

                  return (
                    <tr
                      key={r.id}
                      className="hover:bg-[#f4fafc] transition-colors align-middle"
                    >
                      <td className="px-4 py-3.5 font-semibold text-[#0f2a33] whitespace-nowrap">
                        {formatDateId(r.date)}
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-extrabold text-[#0f2a33]">
                          {r.user.name}
                        </p>
                        <p className="text-[11px] font-mono text-[#567079]">
                          {r.user.nik}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-bold text-[#007c92]">
                          {r.user.position?.name ?? "-"}
                        </p>
                        <p className="text-[11px] text-[#567079]">
                          {r.shift?.name ?? "-"}
                        </p>
                      </td>

                      {/* Direct Inline Photo Thumbnails / Info Tanpa Selfie */}
                      <td className="px-3 py-3">
                        {(r.status === "IZIN" ||
                          r.status === "SAKIT" ||
                          r.status === "CUTI" ||
                          r.status === "LIBUR") &&
                        !r.checkInPhoto ? (
                          <div className="max-w-[175px] mx-auto rounded-xl border border-[#bfeaf2] bg-[#f4fafc] px-2.5 py-2 text-left space-y-1">
                            <span className="inline-block text-[9px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full bg-white text-[#006b7f] border border-[#bfeaf2]">
                              Tanpa Selfie ({r.status})
                            </span>
                            <p
                              title={r.notes || ""}
                              className="text-[10px] text-[#567079] line-clamp-2 leading-snug"
                            >
                              {r.notes || "-"}
                            </p>
                          </div>
                        ) : (
                          <div className="flex items-center justify-center gap-2.5">
                            {/* Foto Masuk */}
                            <div className="flex flex-col items-center gap-1">
                              {r.checkInPhoto ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLightboxPhoto({
                                      src: r.checkInPhoto!,
                                      title: `Foto Masuk • ${r.user.name}`,
                                      subtitle: `${formatDateId(r.date)} • Pukul ${formatTimeWib(r.checkInTime)} WIB`,
                                    })
                                  }
                                  title="Klik untuk memperbesar Foto Masuk"
                                  className="group relative w-14 h-[72px] rounded-xl overflow-hidden border-2 border-emerald-200/90 shadow-xs bg-white shrink-0"
                                >
                                  <img
                                    src={r.checkInPhoto}
                                    alt={`Foto Masuk ${r.user.name}`}
                                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  />
                                  <span className="absolute inset-0 bg-[#0b2830]/0 group-hover:bg-[#0b2830]/35 flex items-center justify-center transition-colors">
                                    <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                                  </span>
                                  <span className="absolute bottom-0 inset-x-0 bg-[#0b2830]/75 text-white text-[9px] font-bold py-0.5 text-center">
                                    Masuk
                                  </span>
                                </button>
                              ) : (
                                <div className="w-14 h-[72px] rounded-xl border border-dashed border-[#bfeaf2] bg-white/50 flex flex-col items-center justify-center text-[#567079]/60 gap-0.5">
                                  <Camera className="w-3.5 h-3.5" />
                                  <span className="text-[9px] font-semibold">
                                    Masuk
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Foto Pulang */}
                            <div className="flex flex-col items-center gap-1">
                              {r.checkOutPhoto ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLightboxPhoto({
                                      src: r.checkOutPhoto!,
                                      title: `Foto Pulang • ${r.user.name}`,
                                      subtitle: `${formatDateId(r.date)} • Pukul ${formatTimeWib(r.checkOutTime)} WIB`,
                                    })
                                  }
                                  title="Klik untuk memperbesar Foto Pulang"
                                  className="group relative w-14 h-[72px] rounded-xl overflow-hidden border-2 border-[#7dd3e1] shadow-xs bg-white shrink-0"
                                >
                                  <img
                                    src={r.checkOutPhoto}
                                    alt={`Foto Pulang ${r.user.name}`}
                                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  />
                                  <span className="absolute inset-0 bg-[#0b2830]/0 group-hover:bg-[#0b2830]/35 flex items-center justify-center transition-colors">
                                    <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                                  </span>
                                  <span className="absolute bottom-0 inset-x-0 bg-[#006b7f]/85 text-white text-[9px] font-bold py-0.5 text-center">
                                    Pulang
                                  </span>
                                </button>
                              ) : (
                                <div className="w-14 h-[72px] rounded-xl border border-dashed border-[#bfeaf2] bg-white/50 flex flex-col items-center justify-center text-[#567079]/60 gap-0.5">
                                  <Camera className="w-3.5 h-3.5" />
                                  <span className="text-[9px] font-semibold">
                                    Pulang
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3.5 text-center whitespace-nowrap">
                        <div className="inline-flex flex-col items-center gap-0.5">
                          <span className="font-mono font-extrabold text-[#0f2a33]">
                            {formatTimeWib(r.checkInTime)} &rarr;{" "}
                            {formatTimeWib(r.checkOutTime)}
                          </span>
                          {r.checkOutTime &&
                            getWibDateString(new Date(r.checkOutTime)) !==
                              r.date.slice(0, 10) && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                +1 hr ({formatDateId(r.checkOutTime)})
                              </span>
                            )}
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#567079]">
                            <Clock className="w-3 h-3 text-[#008fa6]" />
                            {durText}
                          </span>
                        </div>
                      </td>

                      <td className="px-3 py-3.5 text-center">
                        <span className="font-bold text-[#0f2a33] tabular-nums">
                          {r.checkInDistance !== null
                            ? `${r.checkInDistance} m`
                            : "-"}
                        </span>
                        {r.status === "IZIN" ||
                        r.status === "SAKIT" ||
                        r.status === "CUTI" ||
                        r.status === "LIBUR" ? (
                          r.isOutsideRadius && (
                            <span className="block mt-1 text-[10px] font-bold text-[#006b7f] bg-[#eef8fb] border border-[#bfeaf2] rounded-full px-2 py-0.5 whitespace-nowrap">
                              Luar Area ({r.status})
                            </span>
                          )
                        ) : r.isWfh ? (
                          <span className="block mt-1 text-[10px] font-bold text-[#006b7f] bg-[#e6f7fa] border border-[#bfeaf2] rounded-full px-2 py-0.5 whitespace-nowrap">
                            WFH (Luar Lokasi)
                          </span>
                        ) : r.isOutsideRadius ? (
                          <span className="block mt-1 text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 whitespace-nowrap">
                            Dinas / Luar Area
                          </span>
                        ) : null}
                      </td>

                      <td className="px-3 py-3.5 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                              r.status === "HADIR"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : r.status === "TERLAMBAT"
                                  ? "bg-amber-50 text-amber-700 border-amber-200"
                                  : r.status === "SAKIT"
                                    ? "bg-orange-50 text-orange-700 border-orange-200"
                                    : r.status === "LIBUR"
                                      ? "bg-rose-50 text-rose-700 border-rose-200"
                                      : r.status === "ALPHA"
                                        ? "bg-slate-100 text-slate-700 border-slate-300"
                                        : "bg-sky-50 text-sky-700 border-sky-200"
                            }`}
                          >
                            {r.status}
                          </span>
                          {r.dinasStage === "ACTIVE" && (
                            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
                              Sedang Dinas
                            </span>
                          )}
                          {r.dinasStage === "COMPLETED" && (
                            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2] whitespace-nowrap">
                              Dinas Lanjutan
                            </span>
                          )}
                          {r.allowOutsideCheckOut &&
                            !r.checkOutTime &&
                            r.dinasStage !== "ACTIVE" && (
                              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                                Izin Pulang Luar
                              </span>
                            )}
                          {r.isDeviceMismatch && (
                            <span
                              title={r.deviceMismatchNote || "Perangkat berbeda"}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap"
                            >
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              Perangkat Lain
                            </span>
                          )}
                          {r.isDeviceMismatch && r.deviceMismatchNote && (
                            <p className="text-[10px] font-semibold text-rose-700 max-w-[165px] leading-snug">
                              {r.deviceMismatchNote}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-center">
                        <div className="flex flex-col items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelected(r)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/85 hover:bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2] font-bold transition shadow-2xs whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail GPS
                          </button>
                          {!isEksekutif &&
                            viewerRole === "ADMIN" &&
                            r.checkInTime &&
                            !r.checkOutTime &&
                            (r.status === "HADIR" ||
                              r.status === "TERLAMBAT") &&
                            r.dinasStage !== "ACTIVE" && (
                              <button
                                type="button"
                                disabled={togglingOutsideId === r.id}
                                onClick={() => handleToggleOutsideCheckOut(r)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold border transition whitespace-nowrap disabled:opacity-50 ${
                                  r.allowOutsideCheckOut
                                    ? "bg-emerald-50 hover:bg-rose-50 text-emerald-700 hover:text-rose-700 border-emerald-200 hover:border-rose-200"
                                    : "bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200"
                                }`}
                              >
                                <MapPin className="w-3 h-3 shrink-0" />
                                {togglingOutsideId === r.id
                                  ? "Menyimpan..."
                                  : r.allowOutsideCheckOut
                                    ? "Cabut Izin Luar"
                                    : "Izinkan Pulang Luar"}
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {!loading && totalCount > 0 && (
          <div className="px-6 py-4 border-t border-[#e4f2f6] bg-[#f6fbfc] flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#567079]">
              Menampilkan{" "}
              <span className="font-extrabold text-[#0f2a33]">
                {startIndex}&ndash;{endIndex}
              </span>{" "}
              dari{" "}
              <span className="font-extrabold text-[#0f2a33]">
                {totalCount}
              </span>{" "}
              data &bull; Halaman {page} dari {totalPages} (maks. {PAGE_SIZE}{" "}
              per halaman)
            </p>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white hover:bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2] text-xs font-bold transition disabled:opacity-45 disabled:pointer-events-none"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Sebelumnya
              </button>

              <div className="hidden sm:flex items-center gap-1">
                {pageNumbers.map((item, idx) =>
                  item === "..." ? (
                    <span
                      key={`dots-${idx}`}
                      className="px-2 text-xs font-bold text-[#567079]"
                    >
                      &hellip;
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setPage(item)}
                      className={`min-w-[32px] h-8 px-2 rounded-full text-xs font-extrabold transition ${
                        item === page
                          ? "bg-[#007c92] text-white shadow-xs"
                          : "bg-white hover:bg-[#e6f7fa] text-[#0f2a33] border border-[#bfeaf2]"
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}
              </div>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white hover:bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2] text-xs font-bold transition disabled:opacity-45 disabled:pointer-events-none"
              >
                Berikutnya
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Lightbox Zoom Foto Langsung */}
      {lightboxPhoto && (
        <div
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-[60] bg-[#0b2830]/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-admin-up bg-white border border-[#d4ecf2] rounded-3xl max-w-lg w-full p-4 sm:p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-[#0f2a33] truncate">
                  {lightboxPhoto.title}
                </h3>
                <p className="text-[11px] text-[#567079] truncate">
                  {lightboxPhoto.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="p-2 rounded-full bg-white text-[#567079] hover:bg-[#e6f7fa] border border-[#bfeaf2] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden bg-slate-900 border border-[#bfeaf2] max-h-[72vh] flex items-center justify-center">
              <img
                src={lightboxPhoto.src}
                alt={lightboxPhoto.title}
                className="max-h-[72vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal Detail Foto & Koordinat */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-[#0b2830]/60 flex items-center justify-center p-4">
          <div className="animate-admin-up bg-white border border-[#d4ecf2] rounded-3xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#0f2a33]">
                  {selected.user.name}
                </h2>
                <p className="text-xs text-[#567079]">
                  {formatDateId(selected.date)} &bull;{" "}
                  {selected.user.position?.name ?? "-"} &bull;{" "}
                  {selected.shift?.name ?? "-"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-2 rounded-full bg-white text-[#567079] hover:bg-[#e6f7fa] border border-[#bfeaf2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div className="bg-[#f4fafc] border border-[#dceff4] rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="font-extrabold text-[#0f2a33]">
                    Masuk: {formatTimeWib(selected.checkInTime)} WIB
                  </p>
                  {selected.checkInLat && selected.checkInLng && (
                    <a
                      href={`https://www.google.com/maps?q=${selected.checkInLat},${selected.checkInLng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[#007c92] font-bold hover:underline"
                    >
                      <MapPin className="w-3 h-3" />
                      Maps ({selected.checkInDistance} m)
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                {selected.checkInPhoto ? (
                  <img
                    src={selected.checkInPhoto}
                    alt="Foto Masuk"
                    className="w-full aspect-[3/4] object-cover rounded-2xl border border-[#bfeaf2]"
                  />
                ) : (
                  <div className="h-44 rounded-2xl bg-white border border-dashed border-[#bfeaf2] flex items-center justify-center text-[#567079]">
                    Tidak ada foto masuk
                  </div>
                )}
              </div>

              <div className="bg-[#f4fafc] border border-[#dceff4] rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="font-extrabold text-[#0f2a33]">
                    Pulang: {formatTimeWib(selected.checkOutTime)} WIB
                  </p>
                  {selected.checkOutLat && selected.checkOutLng && (
                    <a
                      href={`https://www.google.com/maps?q=${selected.checkOutLat},${selected.checkOutLng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[#007c92] font-bold hover:underline"
                    >
                      <MapPin className="w-3 h-3" />
                      Maps ({selected.checkOutDistance} m)
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                {selected.checkOutPhoto ? (
                  <img
                    src={selected.checkOutPhoto}
                    alt="Foto Pulang"
                    className="w-full aspect-[3/4] object-cover rounded-2xl border border-[#bfeaf2]"
                  />
                ) : (
                  <div className="h-44 rounded-2xl bg-white/60 border border-dashed border-[#bfeaf2] flex items-center justify-center text-[#567079]">
                    Belum absen pulang
                  </div>
                )}
              </div>
            </div>

            {selected.isDeviceMismatch && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-800 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold">
                    Peringatan Perangkat Tidak Sesuai
                  </p>
                  <p className="mt-0.5">
                    {selected.deviceMismatchNote ||
                      "Terdeteksi memakai perangkat yang berbeda dari HP terdaftar."}
                  </p>
                </div>
              </div>
            )}

            {(selected.checkInDeviceName || selected.checkOutDeviceName) && (
              <div className="rounded-2xl bg-[#f4fafc] border border-[#dceff4] p-3 text-[11px] text-[#567079] flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#0f2a33]">
                  <Smartphone className="w-3.5 h-3.5 text-[#008fa6]" />
                  Perangkat:
                </span>
                {selected.checkInDeviceName && (
                  <span>Masuk: {selected.checkInDeviceName}</span>
                )}
                {selected.checkOutDeviceName && (
                  <span>Pulang: {selected.checkOutDeviceName}</span>
                )}
              </div>
            )}

            {selected.dinasStage && selected.dinasStage !== "NONE" && (
              <div className="rounded-2xl bg-[#eef8fb] border border-[#bfeaf2] p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-extrabold text-[#006b7f]">
                    Riwayat Dinas Lanjutan (
                    {selected.dinasStage === "ACTIVE"
                      ? "Sedang Bertugas Dinas"
                      : "Selesai"}
                    )
                  </p>
                  {selected.dinasCheckInNotes && (
                    <span className="text-[11px] font-semibold text-[#0f2a33]">
                      {selected.dinasCheckInNotes}
                    </span>
                  )}
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="bg-white border border-[#dceff4] rounded-2xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-extrabold text-[#0f2a33]">
                        Pulang Sementara:{" "}
                        {formatTimeWib(selected.midCheckOutTime)} WIB
                      </p>
                      {selected.midCheckOutLat && selected.midCheckOutLng && (
                        <a
                          href={`https://www.google.com/maps?q=${selected.midCheckOutLat},${selected.midCheckOutLng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#007c92] font-bold hover:underline"
                        >
                          <MapPin className="w-3 h-3" />
                          Maps ({selected.midCheckOutDistance ?? "-"} m)
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    {selected.midCheckOutPhoto ? (
                      <img
                        src={selected.midCheckOutPhoto}
                        alt="Foto Pulang Sementara"
                        className="w-full aspect-[3/4] object-cover rounded-xl border border-[#bfeaf2]"
                      />
                    ) : (
                      <div className="h-32 rounded-xl bg-slate-50 border border-dashed border-[#bfeaf2] flex items-center justify-center text-[#567079]">
                        Tidak ada foto pulang sementara
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-[#dceff4] rounded-2xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-extrabold text-[#0f2a33]">
                        Masuk Dinas: {formatTimeWib(selected.dinasCheckInTime)}{" "}
                        WIB
                      </p>
                      {selected.dinasCheckInLat && selected.dinasCheckInLng && (
                        <a
                          href={`https://www.google.com/maps?q=${selected.dinasCheckInLat},${selected.dinasCheckInLng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#007c92] font-bold hover:underline"
                        >
                          <MapPin className="w-3 h-3" />
                          Maps ({selected.dinasCheckInDistance ?? "-"} m)
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    {selected.dinasCheckInPhoto ? (
                      <img
                        src={selected.dinasCheckInPhoto}
                        alt="Foto Masuk Dinas"
                        className="w-full aspect-[3/4] object-cover rounded-xl border border-[#bfeaf2]"
                      />
                    ) : (
                      <div className="h-32 rounded-xl bg-slate-50 border border-dashed border-[#bfeaf2] flex items-center justify-center text-[#567079]">
                        Tidak ada foto masuk dinas
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {selected.notes && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900">
                <strong>Catatan:</strong> {selected.notes}
              </div>
            )}

            {!isEksekutif && viewerRole === "ADMIN" && (
              <div className="pt-2 border-t border-[#e4f2f6] flex flex-wrap items-center justify-between gap-2">
                {selected.checkInTime &&
                !selected.checkOutTime &&
                (selected.status === "HADIR" ||
                  selected.status === "TERLAMBAT") &&
                selected.dinasStage !== "ACTIVE" ? (
                  <button
                    type="button"
                    disabled={togglingOutsideId === selected.id}
                    onClick={() => handleToggleOutsideCheckOut(selected)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold transition disabled:opacity-50 ${
                      selected.allowOutsideCheckOut
                        ? "bg-emerald-50 hover:bg-rose-50 text-emerald-700 hover:text-rose-700 border-emerald-200 hover:border-rose-200"
                        : "bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200"
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    {togglingOutsideId === selected.id
                      ? "Menyimpan..."
                      : selected.allowOutsideCheckOut
                        ? "Cabut Izin Pulang Luar Area"
                        : "Izinkan Pulang Luar Area (Dinas)"}
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={deletingAtt}
                  onClick={() => handleDeleteAttendance(selected.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {deletingAtt ? "Menghapus..." : "Hapus Catatan Absensi"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Input Manual */}
      {showManual && (
        <div className="fixed inset-0 z-50 bg-[#0b2830]/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveManual}
            className="animate-admin-up bg-white border border-[#d4ecf2] rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#0f2a33]">
                Input / Koreksi Absensi Manual
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowManual(false);
                  setManualError(null);
                }}
                className="p-2 rounded-full bg-white text-[#567079] hover:bg-[#e6f7fa] border border-[#bfeaf2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {manualError && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {manualError}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#0f2a33] mb-1">
                  Karyawan
                </label>
                <select
                  value={mUserId}
                  onChange={(e) => setMUserId(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2.5 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                >
                  <option value="">-- Pilih Karyawan --</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.nik})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#0f2a33] mb-1">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={mDate}
                    onChange={(e) => setMDate(e.target.value)}
                    required
                    className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#0f2a33] mb-1">
                    Status
                  </label>
                  <select
                    value={mStatus}
                    onChange={(e) => setMStatus(e.target.value)}
                    className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                  >
                    <option value="HADIR">HADIR</option>
                    <option value="TERLAMBAT">TERLAMBAT</option>
                    <option value="IZIN">IZIN</option>
                    <option value="SAKIT">SAKIT</option>
                    <option value="CUTI">CUTI</option>
                    <option value="LIBUR">LIBUR</option>
                    <option value="ALPHA">ALPHA</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#0f2a33] mb-1">
                    Jam Masuk (WIB)
                  </label>
                  <input
                    type="time"
                    value={mCheckIn}
                    onChange={(e) => setMCheckIn(e.target.value)}
                    className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#0f2a33] mb-1">
                    Jam Pulang (WIB)
                  </label>
                  <input
                    type="time"
                    value={mCheckOut}
                    onChange={(e) => setMCheckOut(e.target.value)}
                    className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-[#0f2a33] mb-1">
                  Catatan Admin
                </label>
                <input
                  type="text"
                  value={mNotes}
                  onChange={(e) => setMNotes(e.target.value)}
                  placeholder="Alasan koreksi..."
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingManual}
              className="w-full py-3 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-extrabold shadow-xs transition disabled:opacity-60"
            >
              {savingManual ? "Menyimpan..." : "Simpan Absensi Manual"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}