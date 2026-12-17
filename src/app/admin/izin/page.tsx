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

  async function handleReview(id: number, status: "APPROVED" | "REJECTED") {
    const note = prompt(
      status === "APPROVED"
        ? "Catatan persetujuan (opsional):"
        : "Alasan penolakan (opsional):"
    );
    if (note === null) return;

    const res = await fetch(`/api/admin/leaves/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, reviewNote: note }),
    });
    if (res.ok) loadLeaves();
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
                            onClick={() => handleReview(lv.id, "APPROVED")}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Setujui
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReview(lv.id, "REJECTED")}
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
    </div>
  );
}
