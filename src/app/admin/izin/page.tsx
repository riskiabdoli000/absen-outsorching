"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Paperclip, X } from "lucide-react";
import { formatDateId } from "@/lib/time";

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
    position: { name: string } | null;
    site: { name: string } | null;
  };
}

export default function AdminIzinPage() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [leaves, setLeaves] = useState<LeaveRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState<{
    leave: LeaveRow;
    status: "APPROVED" | "REJECTED";
  } | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/leaves?status=${statusFilter}`);
      const json = await res.json();
      if (json.leaves) setLeaves(json.leaves);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadLeaves();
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
        loadLeaves();
      }
    } catch {
      setReviewError("Terjadi kesalahan jaringan. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Approval Izin, Sakit & Cuti
          </h1>
          <p className="text-sm text-slate-500">
            Pengajuan yang disetujui otomatis tercatat ke data absensi harian
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold bg-white"
        >
          <option value="all">Semua Status</option>
          <option value="PENDING">Menunggu Persetujuan</option>
          <option value="APPROVED">Disetujui</option>
          <option value="REJECTED">Ditolak</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Karyawan</th>
                <th className="text-center px-3 py-3 font-semibold">Jenis</th>
                <th className="text-left px-4 py-3 font-semibold">Tanggal</th>
                <th className="text-left px-4 py-3 font-semibold">Alasan & Bukti</th>
                <th className="text-center px-3 py-3 font-semibold">Status</th>
                <th className="text-center px-4 py-3 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    Memuat pengajuan...
                  </td>
                </tr>
              ) : leaves.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    Tidak ada pengajuan izin/cuti.
                  </td>
                </tr>
              ) : (
                leaves.map((lv) => (
                  <tr key={lv.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{lv.user.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {lv.user.position?.name || "-"} &bull; {lv.user.nik}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 font-bold">
                        {lv.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                      {formatDateId(lv.startDate)} <br /> s/d{" "}
                      {formatDateId(lv.endDate)}
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <p className="text-slate-700">{lv.reason}</p>
                      {lv.attachmentUrl && (
                        <a
                          href={lv.attachmentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-teal-700 font-semibold mt-1 hover:underline"
                        >
                          <Paperclip className="w-3 h-3" />
                          Lihat Lampiran
                        </a>
                      )}
                      {lv.reviewNote && (
                        <p className="text-[11px] text-slate-500 mt-1">
                          Catatan: {lv.reviewNote}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          lv.status === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : lv.status === "REJECTED"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {lv.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {lv.status === "PENDING" ? (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => openReviewModal(lv, "APPROVED")}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Setujui
                          </button>
                          <button
                            type="button"
                            onClick={() => openReviewModal(lv, "REJECTED")}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1"
                          >
                            <X className="w-3.5 h-3.5" />
                            Tolak
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400">Selesai</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Konfirmasi Persetujuan / Penolakan */}
      {reviewTarget && (
        <div
          onClick={closeReviewModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-leave-modal-title"
          className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={confirmReview}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 space-y-4"
          >
            <div className="text-center space-y-3">
              <div
                className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto ${
                  reviewTarget.status === "APPROVED"
                    ? "bg-emerald-50 border-emerald-100 text-emerald-600"
                    : "bg-rose-50 border-rose-100 text-rose-600"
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
                  className="text-base font-extrabold text-slate-900"
                >
                  {reviewTarget.status === "APPROVED"
                    ? "Setujui Pengajuan?"
                    : "Tolak Pengajuan?"}
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Pengajuan{" "}
                  <span className="font-bold text-slate-800">
                    {reviewTarget.leave.type}
                  </span>{" "}
                  oleh{" "}
                  <span className="font-bold text-slate-800">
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
                className="block text-xs font-semibold text-slate-700"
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
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 resize-none disabled:opacity-60"
              />
            </div>

            {reviewError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 font-medium">
                {reviewError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={closeReviewModal}
                className="py-3 px-4 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition disabled:opacity-60"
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
