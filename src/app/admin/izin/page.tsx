"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  Paperclip,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { formatDateId } from "@/lib/time";
import { getAvatarImage } from "@/lib/avatar";

interface LeaveRow {
  id: number;
  type: "IZIN" | "SAKIT" | "CUTI";
  startDate: string;
  endDate: string;
  reason: string;
  attachmentUrl: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewNote: string | null;
  user: {
    nik: string;
    name: string;
    gender?: "LAKI_LAKI" | "PEREMPUAN" | null;
    avatarUrl?: string | null;
    position: { name: string } | null;
    site: { name: string } | null;
  };
  reviewedBy?: { name: string } | null;
}

interface LeaveSummary {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
}

const STATUS_TABS = [
  { key: "all", label: "Semua" },
  { key: "PENDING", label: "Menunggu" },
  { key: "APPROVED", label: "Disetujui" },
  { key: "REJECTED", label: "Ditolak" },
] as const;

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

function calcDaysInclusive(startIso: string, endIso: string): number {
  const start = new Date(startIso.slice(0, 10));
  const end = new Date(endIso.slice(0, 10));
  const diff = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  return diff > 0 ? diff : 1;
}

export default function AdminIzinPage() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [leaves, setLeaves] = useState<LeaveRow[]>([]);
  const [summary, setSummary] = useState<LeaveSummary>({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState<{
    leave: LeaveRow;
    status: "APPROVED" | "REJECTED";
  } | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const loadLeaves = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      try {
        const qs = new URLSearchParams({
          status: statusFilter,
          search,
          page: String(page),
          limit: String(PAGE_SIZE),
        });
        const res = await fetch(`/api/admin/leaves?${qs.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (json.leaves) setLeaves(json.leaves);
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
    [statusFilter, search, page]
  );

  useEffect(() => {
    loadLeaves(false);
  }, [loadLeaves]);

  useEffect(() => {
    if (!reviewTarget) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) {
        setReviewTarget(null);
        setReviewNote("");
        setReviewError(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [reviewTarget, submitting]);

  function openReviewModal(leave: LeaveRow, status: "APPROVED" | "REJECTED") {
    setReviewTarget({ leave, status });
    setReviewNote("");
    setReviewError(null);
  }

  function closeReviewModal() {
    if (submitting) return;
    setReviewTarget(null);
    setReviewNote("");
    setReviewError(null);
  }

  async function confirmReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewTarget) return;
    setSubmitting(true);
    setReviewError(null);
    try {
      const res = await fetch(`/api/admin/leaves/${reviewTarget.leave.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: reviewTarget.status,
          reviewNote: reviewNote.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setReviewError(json.error || "Gagal memproses pengajuan.");
      } else {
        setReviewTarget(null);
        setReviewNote("");
        loadLeaves(true);
      }
    } catch {
      setReviewError("Terjadi kesalahan jaringan. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  const startIndex = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(totalCount, page * PAGE_SIZE);
  const pageNumbers = getPageNumbers(page, totalPages);

  return (
    <div className="space-y-6 pb-6">
      {/* Hero Summary Banner */}
      <section className="animate-admin-up relative rounded-[1.75rem] bg-[#007c92] border border-[#00687a] text-white overflow-hidden shadow-md p-6 lg:p-7">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#00687a] border border-white/20 px-3 py-1 rounded-full text-cyan-50">
              <FileCheck2 className="w-3.5 h-3.5" />
              Persetujuan Ketidakhadiran
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight">
              Approval Izin, Sakit &amp; Cuti
            </h1>
            <p className="text-xs sm:text-sm text-cyan-50/90 leading-relaxed">
              Tinjau pengajuan ketidakhadiran karyawan beserta lampiran bukti.
              Pengajuan yang disetujui otomatis tercatat ke absensi harian.
            </p>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => loadLeaves(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white hover:bg-[#e6f7fa] active:scale-[0.98] text-[#006b7f] text-xs font-extrabold shadow-xs transition disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                {refreshing ? "Menyegarkan..." : "Segarkan Pengajuan"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[98px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Menunggu
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {summary.pending}
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[98px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Disetujui
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {summary.approved}
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[98px]">
              <p className="text-[11px] text-cyan-100 font-semibold">Ditolak</p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {summary.rejected}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar & Search */}
      <section
        style={{ animationDelay: "80ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            const count =
              tab.key === "all"
                ? summary.total
                : tab.key === "PENDING"
                  ? summary.pending
                  : tab.key === "APPROVED"
                    ? summary.approved
                    : summary.rejected;

            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.key);
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition ${
                  active
                    ? "bg-[#0a5e70] text-white border-[#0a5e70] shadow-sm shadow-[#007c92]/20"
                    : "bg-white/80 hover:bg-[#e6f7fa] text-[#0f2a33] border-[#bfeaf2]"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-[#e6f7fa] text-[#007c92]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#008fa6] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama, NIK, atau alasan..."
            className="w-full pl-8 pr-3 py-2 rounded-full border border-[#bfeaf2] bg-white/85 text-xs text-[#0f2a33] placeholder:text-[#567079]/65 focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
          />
        </div>
      </section>

      {/* Table Card */}
      <section
        style={{ animationDelay: "140ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#e4f2f6] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#0f2a33]">
              Daftar Pengajuan Karyawan
            </h2>
            <p className="text-[11px] text-[#567079]">
              Menampilkan {startIndex}&ndash;{endIndex} dari {totalCount}{" "}
              pengajuan &bull; Maks. {PAGE_SIZE} data per halaman
            </p>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]">
            {totalCount} Data
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#eef8fb] text-[#0f2a33] text-[11px] uppercase tracking-wider">
              <tr>
                <th className="text-left px-5 py-3.5 font-bold">Karyawan</th>
                <th className="text-center px-3 py-3.5 font-bold">Jenis</th>
                <th className="text-left px-4 py-3.5 font-bold">
                  Periode Tanggal
                </th>
                <th className="text-left px-4 py-3.5 font-bold">
                  Alasan &amp; Bukti
                </th>
                <th className="text-center px-3 py-3.5 font-bold">Status</th>
                <th className="text-center px-5 py-3.5 font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef6f8]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-[#567079]">
                    Memuat data pengajuan...
                  </td>
                </tr>
              ) : leaves.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-[#567079]">
                    Tidak ada pengajuan izin, sakit, atau cuti yang sesuai.
                  </td>
                </tr>
              ) : (
                leaves.map((lv) => {
                  const avatarSrc = getAvatarImage(
                    lv.user.position?.name,
                    lv.user.gender,
                    lv.user.avatarUrl
                  );
                  const days = calcDaysInclusive(lv.startDate, lv.endDate);

                  return (
                    <tr
                      key={lv.id}
                      className="hover:bg-[#f4fafc] transition-colors align-top"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3 min-w-[190px]">
                          <div className="w-10 h-10 rounded-xl bg-white border border-[#bfeaf2] overflow-hidden shrink-0">
                            <img
                              src={avatarSrc}
                              alt={lv.user.name}
                              className="w-full h-full object-cover object-top"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-extrabold text-[#0f2a33] truncate">
                              {lv.user.name}
                            </p>
                            <p className="text-[11px] text-[#567079] truncate">
                              {lv.user.position?.name || "-"} &bull;{" "}
                              <span className="font-mono">{lv.user.nik}</span>
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3.5 text-center">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                            lv.type === "SAKIT"
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : lv.type === "CUTI"
                                ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                : "bg-[#e6f7fa] text-[#006b7f] border-[#bfeaf2]"
                          }`}
                        >
                          {lv.type}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-bold text-[#0f2a33]">
                          <CalendarRange className="w-3.5 h-3.5 text-[#008fa6]" />
                          {days} hari
                        </div>
                        <p className="text-[11px] text-[#567079] mt-0.5">
                          {formatDateId(lv.startDate)}
                          {lv.startDate.slice(0, 10) !== lv.endDate.slice(0, 10) &&
                            ` s/d ${formatDateId(lv.endDate)}`}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 max-w-xs space-y-1.5">
                        <p className="text-[#0f2a33] leading-relaxed">
                          {lv.reason}
                        </p>
                        {lv.attachmentUrl && (
                          <a
                            href={lv.attachmentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/85 border border-[#bfeaf2] text-[#007c92] font-bold hover:bg-[#e6f7fa] transition"
                          >
                            <Paperclip className="w-3 h-3" />
                            Lihat Lampiran
                          </a>
                        )}
                        {lv.reviewNote && (
                          <p className="text-[11px] text-[#567079] bg-[#f3fafc] border border-[#bfeaf2]/70 rounded-xl px-2.5 py-1.5">
                            <span className="font-bold text-[#0f2a33]">
                              Catatan Admin:
                            </span>{" "}
                            {lv.reviewNote}
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-3.5 text-center">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                            lv.status === "APPROVED"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : lv.status === "REJECTED"
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                        >
                          {lv.status === "PENDING"
                            ? "MENUNGGU"
                            : lv.status === "APPROVED"
                              ? "DISETUJUI"
                              : "DITOLAK"}
                        </span>
                      </td>

                      <td className="px-5 py-3.5 text-center">
                        {lv.status === "PENDING" ? (
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => openReviewModal(lv, "APPROVED")}
                              className="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 shadow-xs transition"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Setujui
                            </button>
                            <button
                              type="button"
                              onClick={() => openReviewModal(lv, "REJECTED")}
                              className="px-3 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1 shadow-xs transition"
                            >
                              <X className="w-3.5 h-3.5" />
                              Tolak
                            </button>
                          </div>
                        ) : (
                          <div className="text-[11px] text-[#567079]">
                            <span className="font-semibold">Selesai</span>
                            {lv.reviewedBy?.name && (
                              <p className="text-[10px] text-[#567079]/80">
                                oleh {lv.reviewedBy.name}
                              </p>
                            )}
                          </div>
                        )}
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

      {/* Modal Konfirmasi Persetujuan / Penolakan */}
      {reviewTarget && (
        <div
          onClick={closeReviewModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-leave-modal-title"
          className="fixed inset-0 z-[100] bg-[#0b2830]/60 flex items-center justify-center p-4"
        >
          <form
            onSubmit={confirmReview}
            onClick={(e) => e.stopPropagation()}
            className="animate-admin-up w-full max-w-[400px] bg-white rounded-3xl p-6 shadow-2xl border border-[#d4ecf2] space-y-4"
          >
            <div className="text-center space-y-3">
              <div
                className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto ${
                  reviewTarget.status === "APPROVED"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-600"
                    : "bg-rose-50 border-rose-200 text-rose-600"
                }`}
              >
                {reviewTarget.status === "APPROVED" ? (
                  <Check className="w-6 h-6" />
                ) : (
                  <X className="w-6 h-6" />
                )}
              </div>

              <div className="space-y-1">
                <h2
                  id="review-leave-modal-title"
                  className="text-base font-extrabold text-[#0f2a33]"
                >
                  {reviewTarget.status === "APPROVED"
                    ? "Setujui Pengajuan?"
                    : "Tolak Pengajuan?"}
                </h2>
                <p className="text-xs text-[#567079] leading-relaxed">
                  Pengajuan{" "}
                  <span className="font-bold text-[#0f2a33]">
                    {reviewTarget.leave.type}
                  </span>{" "}
                  oleh{" "}
                  <span className="font-bold text-[#0f2a33]">
                    {reviewTarget.leave.user.name}
                  </span>{" "}
                  ({formatDateId(reviewTarget.leave.startDate)} s/d{" "}
                  {formatDateId(reviewTarget.leave.endDate)}).
                </p>
              </div>
            </div>

            <div className="space-y-1.5 text-left">
              <label
                htmlFor="review-note-input"
                className="block text-xs font-bold text-[#0f2a33]"
              >
                {reviewTarget.status === "APPROVED"
                  ? "Catatan Persetujuan (opsional)"
                  : "Alasan Penolakan (opsional)"}
              </label>
              <textarea
                id="review-note-input"
                rows={3}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder={
                  reviewTarget.status === "APPROVED"
                    ? "Tambahkan catatan persetujuan jika diperlukan..."
                    : "Tuliskan alasan penolakan jika diperlukan..."
                }
                disabled={submitting}
                className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2.5 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6] resize-none disabled:opacity-60"
              />
            </div>

            {reviewError && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 font-medium">
                {reviewError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={closeReviewModal}
                className="py-3 px-4 rounded-full border border-[#bfeaf2] bg-white hover:bg-[#e6f7fa] text-[#006b7f] text-xs font-bold transition disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`py-3 px-4 rounded-full active:scale-[0.98] text-white text-xs font-bold shadow-md transition disabled:opacity-60 ${
                  reviewTarget.status === "APPROVED"
                    ? "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20"
                    : "bg-rose-600 hover:bg-rose-700 shadow-rose-600/20"
                }`}
              >
                {submitting
                  ? "Menyimpan..."
                  : reviewTarget.status === "APPROVED"
                    ? "Ya, Setujui"
                    : "Ya, Tolak"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}