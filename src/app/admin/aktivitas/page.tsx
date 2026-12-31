"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Globe,
  History,
  LogIn,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  X,
  XCircle,
} from "lucide-react";
import { formatDateId, getWibDateString } from "@/lib/time";

type ActivityTypeValue = "LOGIN" | "LOGOUT" | "APPROVE_LEAVE" | "REJECT_LEAVE";
type RoleValue = "ADMIN" | "EKSEKUTIF";

interface ActivityLogRow {
  id: number;
  type: ActivityTypeValue;
  actorId: number | null;
  actorName: string;
  actorNik: string;
  actorRole: RoleValue;
  targetUserId: number | null;
  targetName: string | null;
  targetNik: string | null;
  leaveId: number | null;
  description: string;
  metadata: {
    position?: string | null;
    site?: string | null;
    deviceName?: string | null;
    isDeviceMismatch?: boolean;
    deviceMismatchNote?: string | null;
    leaveType?: string;
    startDate?: string;
    endDate?: string;
    reason?: string;
    reviewNote?: string | null;
    previousStatus?: string;
  } | null;
  ipAddress: string | null;
  userAgent: string | null;
  deviceSummary: string;
  createdAt: string;
  actor: {
    id: number;
    avatarUrl?: string | null;
    gender: "LAKI_LAKI" | "PEREMPUAN" | null;
    position: { name: string } | null;
  } | null;
  targetUser: {
    id: number;
    position: { name: string } | null;
  } | null;
}

const PAGE_SIZE = 20;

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

function formatWibDateShort(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatWibTimeWithSec(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function getRoleBadgeStyle(role: RoleValue): {
  label: string;
  className: string;
} {
  if (role === "ADMIN") {
    return {
      label: "ADMIN",
      className: "bg-[#e6f7fa] text-[#006b7f] border-[#bfeaf2]",
    };
  }
  return {
    label: "EKSEKUTIF",
    className: "bg-indigo-50 text-indigo-700 border-indigo-200",
  };
}

function getActivityMeta(type: ActivityTypeValue) {
  if (type === "APPROVE_LEAVE") {
    return {
      label: "Setujui Izin",
      className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      Icon: CheckCircle2,
    };
  }
  if (type === "REJECT_LEAVE") {
    return {
      label: "Tolak Izin",
      className: "bg-rose-50 text-rose-700 border-rose-200",
      Icon: XCircle,
    };
  }
  if (type === "LOGOUT") {
    return {
      label: "Logout Sistem",
      className: "bg-amber-50 text-amber-800 border-amber-200",
      Icon: LogOut,
    };
  }
  return {
    label: "Login Sistem",
    className: "bg-sky-50 text-sky-700 border-sky-200",
    Icon: LogIn,
  };
}

export default function AdminAktivitasPage() {
  const today = getWibDateString(new Date());
  const defaultStart = getWibDateString(
    new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)
  );

  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(today);
  const [typeFilter, setTypeFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<ActivityLogRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState({
    total: 0,
    loginCount: 0,
    logoutCount: 0,
    approveCount: 0,
    rejectCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<ActivityLogRow | null>(null);

  const loadData = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      try {
        const qs = new URLSearchParams({
          startDate,
          endDate,
          type: typeFilter,
          actorRole: roleFilter,
          search,
          page: String(page),
          limit: String(PAGE_SIZE),
        });
        const res = await fetch(`/api/admin/activity-logs?${qs.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (json.logs) setRows(json.logs);
        if (json.summary) setSummary(json.summary);
        if (json.pagination) {
          setTotalCount(json.pagination.totalCount);
          setTotalPages(json.pagination.totalPages);
          if (json.pagination.page !== page) {
            setPage(json.pagination.page);
          }
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [startDate, endDate, typeFilter, roleFilter, search, page]
  );

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const startIndex = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(totalCount, page * PAGE_SIZE);
  const pageNumbers = getPageNumbers(page, totalPages);

  return (
    <div className="space-y-6 pb-6">
      {/* Hero Banner (Solid Cyan-Teal) */}
      <section className="animate-admin-up relative rounded-[1.75rem] bg-[#007c92] border border-[#00687a] text-white overflow-hidden shadow-md p-6 lg:p-7">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#00687a] border border-white/20 px-3 py-1 rounded-full text-cyan-50">
              <History className="w-3.5 h-3.5" />
              Audit Trail &amp; Keamanan Sistem
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight">
              Log Aktivitas
            </h1>
            <p className="text-xs sm:text-sm text-cyan-50/90 leading-relaxed">
              Pantau aktivitas akun <strong>Admin</strong> dan{" "}
              <strong>Eksekutif</strong> (login, logout, serta keputusan
              persetujuan atau penolakan pengajuan izin) secara kronologis.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => loadData(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white hover:bg-[#e6f7fa] active:scale-[0.98] text-[#006b7f] text-xs font-extrabold shadow-xs transition disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                {refreshing ? "Memuat..." : "Segarkan"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[96px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Total Log
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {summary.total}
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[96px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Login / Logout
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {summary.loginCount}
                <span className="text-xs font-semibold text-amber-200">
                  /{summary.logoutCount}
                </span>
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[96px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Setujui / Tolak
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {summary.approveCount}
                <span className="text-xs font-semibold text-rose-200">
                  /{summary.rejectCount}
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section
        style={{ animationDelay: "60ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-4 sm:p-5 grid sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end"
      >
        <div className="lg:col-span-2">
          <label className="text-[11px] font-bold text-[#0f2a33] block mb-1.5">
            Dari Tanggal
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              const nextStart = e.target.value;
              setStartDate(nextStart);
              if (endDate < nextStart) setEndDate(nextStart);
              setPage(1);
            }}
            className="w-full rounded-full border border-[#bfeaf2] bg-white/90 px-3.5 py-2 text-xs font-semibold text-[#0f2a33] focus:outline-none focus:border-[#007c92]"
          />
        </div>

        <div className="lg:col-span-2">
          <label className="text-[11px] font-bold text-[#0f2a33] block mb-1.5">
            Sampai Tanggal
          </label>
          <input
            type="date"
            value={endDate}
            min={startDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-full border border-[#bfeaf2] bg-white/90 px-3.5 py-2 text-xs font-semibold text-[#0f2a33] focus:outline-none focus:border-[#007c92]"
          />
        </div>

        <div className="lg:col-span-2">
          <label className="text-[11px] font-bold text-[#0f2a33] block mb-1.5">
            Jenis Aktivitas
          </label>
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-full border border-[#bfeaf2] bg-white/90 px-3.5 py-2 text-xs font-semibold text-[#0f2a33] focus:outline-none focus:border-[#007c92]"
          >
            <option value="all">Semua Aktivitas</option>
            <option value="LOGIN">Login Sistem</option>
            <option value="LOGOUT">Logout Sistem</option>
            <option value="APPROVE_LEAVE">Setujui Izin</option>
            <option value="REJECT_LEAVE">Tolak Izin</option>
          </select>
        </div>

        <div className="lg:col-span-2">
          <label className="text-[11px] font-bold text-[#0f2a33] block mb-1.5">
            Role Pelaku
          </label>
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-full border border-[#bfeaf2] bg-white/90 px-3.5 py-2 text-xs font-semibold text-[#0f2a33] focus:outline-none focus:border-[#007c92]"
          >
            <option value="all">Admin &amp; Eksekutif</option>
            <option value="ADMIN">Admin</option>
            <option value="EKSEKUTIF">Eksekutif</option>
          </select>
        </div>

        <div className="sm:col-span-2 lg:col-span-4">
          <label className="text-[11px] font-bold text-[#0f2a33] block mb-1.5">
            Cari Nama / NIK / IP / Keterangan
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-[#008fa6] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Ketik nama pelaku, NIK, karyawan, atau IP..."
              className="w-full rounded-full border border-[#bfeaf2] bg-white/90 pl-10 pr-4 py-2 text-xs text-[#0f2a33] focus:outline-none focus:border-[#007c92]"
            />
          </div>
        </div>
      </section>

      {/* Tabel Log Aktivitas */}
      <section
        style={{ animationDelay: "120ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#e4f2f6] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#0f2a33]">
              Riwayat Aktivitas Terbaru
            </h2>
            <p className="text-xs text-[#567079]">
              Diurutkan dari kejadian paling baru (Zona Waktu WIB)
            </p>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]">
            {totalCount} Data Ditemukan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#eef8fb] text-[#0f2a33] text-[11px] uppercase tracking-wider">
              <tr>
                <th className="text-left px-4 py-3.5 font-bold">Waktu (WIB)</th>
                <th className="text-left px-4 py-3.5 font-bold">Jenis</th>
                <th className="text-left px-4 py-3.5 font-bold">
                  Pelaku (User)
                </th>
                <th className="text-left px-4 py-3.5 font-bold">
                  Keterangan Aktivitas
                </th>
                <th className="text-left px-4 py-3.5 font-bold">
                  Perangkat &amp; IP
                </th>
                <th className="text-center px-4 py-3.5 font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef6f8]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-[#567079]">
                    Memuat log aktivitas...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-[#567079]">
                    Belum ada aktivitas tercatat untuk rentang tanggal dan
                    filter yang dipilih.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const meta = getActivityMeta(r.type);
                  const ActIcon = meta.Icon;
                  const roleBadge = getRoleBadgeStyle(r.actorRole);

                  return (
                    <tr
                      key={r.id}
                      className="hover:bg-[#f4fafc] transition-colors align-top"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="font-bold text-[#0f2a33]">
                          {formatWibDateShort(r.createdAt)}
                        </p>
                        <p className="text-[11px] font-mono font-semibold text-[#007c92] flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3 shrink-0" />
                          {formatWibTimeWithSec(r.createdAt)} WIB
                        </p>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${meta.className}`}
                        >
                          <ActIcon className="w-3.5 h-3.5 shrink-0" />
                          {meta.label}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-[#007c92] text-white flex items-center justify-center font-extrabold text-[11px] shrink-0">
                            {r.actorName.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="font-extrabold text-[#0f2a33] truncate max-w-[180px]">
                              {r.actorName}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              <span className="text-[10px] font-mono text-[#567079]">
                                {r.actorNik}
                              </span>
                              <span
                                className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full border ${roleBadge.className}`}
                              >
                                {roleBadge.label}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 max-w-md">
                        <p className="font-semibold text-[#0f2a33] leading-relaxed">
                          {r.description}
                        </p>

                        {r.type === "LOGIN" && r.metadata?.isDeviceMismatch && (
                          <div className="mt-1.5 inline-flex items-start gap-1.5 px-2.5 py-1 rounded-xl bg-rose-50 border border-rose-200 text-[10px] font-bold text-rose-700">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>
                              {r.metadata.deviceMismatchNote ||
                                "Login terdeteksi menggunakan perangkat berbeda"}
                            </span>
                          </div>
                        )}

                        {(r.type === "APPROVE_LEAVE" ||
                          r.type === "REJECT_LEAVE") &&
                          r.metadata?.reviewNote && (
                            <p className="mt-1.5 text-[11px] text-[#567079] bg-[#f4fafc] border border-[#dceff4] rounded-xl px-2.5 py-1.5 inline-block">
                              <strong className="text-[#0f2a33]">
                                Catatan Peninjau:
                              </strong>{" "}
                              {r.metadata.reviewNote}
                            </p>
                          )}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-[11px] text-[#567079] space-y-1">
                        <p className="flex items-center gap-1.5 font-mono font-semibold text-[#0f2a33]">
                          <Globe className="w-3 h-3 text-[#008fa6] shrink-0" />
                          {r.ipAddress || "unknown"}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Smartphone className="w-3 h-3 text-[#008fa6] shrink-0" />
                          <span>
                            {r.metadata?.deviceName || r.deviceSummary}
                          </span>
                        </p>
                      </td>

                      <td className="px-4 py-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => setSelected(r)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2] font-bold transition shadow-2xs whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Detail
                        </button>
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
              aktivitas &bull; Halaman {page} dari {totalPages} (maks.{" "}
              {PAGE_SIZE} per halaman)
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

      {/* Modal Detail Log Aktivitas */}
      {selected && (
        <div
          onClick={() => setSelected(null)}
          className="fixed inset-0 z-50 bg-[#0b2830]/60 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-admin-up bg-white border border-[#d4ecf2] rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${
                    getActivityMeta(selected.type).className
                  }`}
                >
                  {getActivityMeta(selected.type).label}
                </span>
                <h3 className="text-lg font-extrabold text-[#0f2a33] mt-2">
                  Detail Aktivitas #{selected.id}
                </h3>
                <p className="text-xs text-[#567079]">
                  {formatWibDateShort(selected.createdAt)} pukul{" "}
                  {formatWibTimeWithSec(selected.createdAt)} WIB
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

            <div className="rounded-2xl bg-[#f4fafc] border border-[#dceff4] p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#567079] font-semibold">Pelaku</span>
                <span className="font-extrabold text-[#0f2a33]">
                  {selected.actorName} ({selected.actorNik})
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#567079] font-semibold">Role</span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                    getRoleBadgeStyle(selected.actorRole).className
                  }`}
                >
                  <ShieldCheck className="w-3 h-3" />
                  {selected.actorRole}
                </span>
              </div>
              {selected.targetName && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#567079] font-semibold">
                    Karyawan Terkait
                  </span>
                  <span className="font-bold text-[#0f2a33]">
                    {selected.targetName} ({selected.targetNik || "-"})
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#567079] font-semibold">Alamat IP</span>
                <span className="font-mono font-bold text-[#0f2a33]">
                  {selected.ipAddress || "unknown"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#567079] font-semibold">
                  Perangkat / Browser
                </span>
                <span className="font-semibold text-[#0f2a33] text-right">
                  {selected.metadata?.deviceName || selected.deviceSummary}
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-[#dceff4] p-4 space-y-2 text-xs">
              <p className="font-extrabold text-[#0f2a33]">Uraian Aktivitas</p>
              <p className="text-[#567079] leading-relaxed">
                {selected.description}
              </p>

              {(selected.type === "APPROVE_LEAVE" ||
                selected.type === "REJECT_LEAVE") &&
                selected.metadata && (
                  <div className="pt-2 border-t border-[#eef6f8] space-y-1.5">
                    <p>
                      <strong className="text-[#0f2a33]">Jenis &amp; Periode:</strong>{" "}
                      <span className="text-[#567079]">
                        {selected.metadata.leaveType} (
                        {selected.metadata.startDate
                          ? formatDateId(
                              new Date(
                                `${selected.metadata.startDate}T00:00:00+07:00`
                              )
                            )
                          : "-"}{" "}
                        s.d.{" "}
                        {selected.metadata.endDate
                          ? formatDateId(
                              new Date(
                                `${selected.metadata.endDate}T00:00:00+07:00`
                              )
                            )
                          : "-"}
                        )
                      </span>
                    </p>
                    {selected.metadata.reason && (
                      <p>
                        <strong className="text-[#0f2a33]">
                          Alasan Pengajuan:
                        </strong>{" "}
                        <span className="text-[#567079]">
                          {selected.metadata.reason}
                        </span>
                      </p>
                    )}
                    {selected.metadata.reviewNote && (
                      <p>
                        <strong className="text-[#0f2a33]">
                          Catatan Peninjau:
                        </strong>{" "}
                        <span className="text-[#567079]">
                          {selected.metadata.reviewNote}
                        </span>
                      </p>
                    )}
                  </div>
                )}

              {selected.type === "LOGIN" &&
                selected.metadata?.isDeviceMismatch && (
                  <div className="mt-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-rose-700 font-semibold flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      {selected.metadata.deviceMismatchNote ||
                        "Terdeteksi login dari perangkat berbeda."}
                    </span>
                  </div>
                )}

              {selected.userAgent && (
                <p className="pt-2 border-t border-[#eef6f8] text-[10px] font-mono text-[#567079] break-all">
                  User-Agent: {selected.userAgent}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
