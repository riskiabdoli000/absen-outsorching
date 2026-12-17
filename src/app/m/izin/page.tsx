"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarRange,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  Paperclip,
  Send,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { formatDateId, getWibDateString } from "@/lib/time";

interface LeaveItem {
  id: number;
  type: "IZIN" | "SAKIT" | "CUTI";
  startDate: string;
  endDate: string;
  reason: string;
  attachmentUrl: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewNote: string | null;
  reviewedBy: { name: string } | null;
}

const LEAVE_TYPE_STYLE: Record<string, string> = {
  IZIN: "bg-sky-50 text-sky-800 border-sky-200",
  SAKIT: "bg-orange-50 text-orange-800 border-orange-200",
  CUTI: "bg-teal-50 text-teal-800 border-teal-200",
};

const LEAVE_STATUS_CONFIG: Record<
  string,
  { badge: string; label: string; icon: typeof Clock }
> = {
  PENDING: {
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    label: "Menunggu",
    icon: Clock,
  },
  APPROVED: {
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    label: "Disetujui",
    icon: CheckCircle2,
  },
  REJECTED: {
    badge: "bg-rose-50 text-rose-800 border-rose-200",
    label: "Ditolak",
    icon: XCircle,
  },
};

function calcDaySpan(startStr: string, endStr: string): number {
  const s = new Date(startStr.slice(0, 10));
  const e = new Date(endStr.slice(0, 10));
  const diff = Math.round((e.getTime() - s.getTime()) / (24 * 60 * 60 * 1000));
  return diff >= 0 ? diff + 1 : 1;
}

export default function MobileLeavesPage() {
  const today = getWibDateString(new Date());
  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [filterStatus, setFilterStatus] = useState<
    "ALL" | "PENDING" | "APPROVED" | "REJECTED"
  >("ALL");

  const [type, setType] = useState<"IZIN" | "SAKIT" | "CUTI">("IZIN");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [reason, setReason] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  async function loadLeaves() {
    setLoading(true);
    try {
      const res = await fetch("/api/employee/leaves");
      const json = await res.json();
      if (json.leaves) setLeaves(json.leaves);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLeaves();
  }, []);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const lv of leaves) {
      if (lv.status === "PENDING") pending++;
      else if (lv.status === "APPROVED") approved++;
      else if (lv.status === "REJECTED") rejected++;
    }
    return { pending, approved, rejected };
  }, [leaves]);

  const filteredLeaves = useMemo(() => {
    if (filterStatus === "ALL") return leaves;
    return leaves.filter((lv) => lv.status === filterStatus);
  }, [leaves, filterStatus]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const fd = new FormData();
      fd.append("type", type);
      fd.append("startDate", startDate);
      fd.append("endDate", endDate);
      fd.append("reason", reason);
      if (file) fd.append("attachment", file);

      const res = await fetch("/api/employee/leaves", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          ok: false,
          msg: json.error || "Gagal mengirim pengajuan.",
        });
      } else {
        setFeedback({ ok: true, msg: json.message });
        setReason("");
        setFile(null);
        setShowForm(false);
        loadLeaves();
      }
    } catch {
      setFeedback({ ok: false, msg: "Terjadi kesalahan jaringan." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="px-4 pt-5 pb-4 space-y-4">
      {/* Header Gradient Serasi dengan Beranda */}
      <div className="relative rounded-[1.75rem] bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 text-white p-5 overflow-hidden shadow-xl shadow-teal-900/15 space-y-4">
        <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-emerald-400/15 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-teal-100/80 uppercase tracking-wider">
              Layanan Karyawan
            </p>
            <h1 className="text-xl font-extrabold tracking-tight mt-0.5">
              Izin, Sakit &amp; Cuti
            </h1>
            <p className="text-xs text-teal-100/85 mt-0.5">
              Ajukan ketidakhadiran &amp; pantau status persetujuan
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-white hover:bg-slate-100 active:scale-[0.98] text-slate-900 text-xs font-bold shadow-md transition"
          >
            {showForm ? (
              <>
                <X className="w-3.5 h-3.5" />
                Tutup
              </>
            ) : (
              <>
                <FilePlus2 className="w-3.5 h-3.5 text-teal-700" />
                Ajukan
              </>
            )}
          </button>
        </div>

        {/* Ringkasan Status Pengajuan */}
        <div className="relative z-10 grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10 px-3 py-2 text-center">
            <p className="text-base font-extrabold text-amber-300">
              {counts.pending}
            </p>
            <p className="text-[10px] text-teal-100/90 font-medium">Menunggu</p>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10 px-3 py-2 text-center">
            <p className="text-base font-extrabold text-emerald-300">
              {counts.approved}
            </p>
            <p className="text-[10px] text-teal-100/90 font-medium">Disetujui</p>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10 px-3 py-2 text-center">
            <p className="text-base font-extrabold text-rose-300">
              {counts.rejected}
            </p>
            <p className="text-[10px] text-teal-100/90 font-medium">Ditolak</p>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-2xl p-3.5 text-xs font-semibold border ${
            feedback.ok
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {/* Collapsible Smooth Form Pengajuan */}
      <div
        className={`grid transition-all duration-300 ease-out ${
          showForm ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-4"
          >
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                Jenis Pengajuan
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["IZIN", "SAKIT", "CUTI"] as const).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setType(item)}
                    tabIndex={showForm ? 0 : -1}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition ${
                      type === item
                        ? "bg-gradient-to-r from-teal-700 to-teal-800 text-white border-teal-700 shadow-sm"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                  tabIndex={showForm ? 0 : -1}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 focus:bg-white transition"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tanggal Selesai
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                  tabIndex={showForm ? 0 : -1}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Alasan / Keterangan
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                tabIndex={showForm ? 0 : -1}
                placeholder="Tuliskan alasan ketidakhadiran secara jelas..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 focus:bg-white transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Lampiran Bukti / Surat Dokter (Opsional)
              </label>
              <label className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 hover:border-teal-500 px-3.5 py-3 cursor-pointer transition">
                <span className="flex items-center gap-2 text-xs text-slate-600 truncate">
                  <Upload className="w-4 h-4 text-teal-600 shrink-0" />
                  <span className="truncate">
                    {file ? file.name : "Pilih foto atau file PDF (maks. 5 MB)"}
                  </span>
                </span>
                {file && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setFile(null);
                    }}
                    className="p-1 rounded-full bg-slate-200 text-slate-600 hover:bg-slate-300"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
                <input
                  type="file"
                  accept="image/*,.pdf"
                  tabIndex={showForm ? 0 : -1}
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              tabIndex={showForm ? 0 : -1}
              className="w-full py-3.5 rounded-full bg-gradient-to-r from-teal-700 to-emerald-700 hover:from-teal-800 hover:to-emerald-800 active:scale-[0.99] text-white text-xs font-bold shadow-lg shadow-teal-900/15 flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {submitting ? "Mengirim..." : "Kirim Pengajuan"}
            </button>
          </form>
        </div>
      </div>

      {/* Filter Status Pengajuan */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {(
          [
            { key: "ALL", label: "Semua" },
            { key: "PENDING", label: "Menunggu" },
            { key: "APPROVED", label: "Disetujui" },
            { key: "REJECTED", label: "Ditolak" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilterStatus(tab.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${
              filterStatus === tab.key
                ? "bg-teal-700 text-white border-teal-700 shadow-xs"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Daftar Riwayat Pengajuan */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-28 rounded-2xl bg-slate-200" />
          <div className="h-28 rounded-2xl bg-slate-200" />
        </div>
      ) : filteredLeaves.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-xs text-slate-500 shadow-xs">
          <FileText className="w-9 h-9 text-slate-300 mx-auto mb-2" />
          <p className="font-semibold text-slate-700">
            {filterStatus === "ALL"
              ? "Belum ada riwayat pengajuan"
              : "Tidak ada pengajuan dengan status ini"}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Tekan tombol &ldquo;Ajukan&rdquo; di kanan atas untuk membuat pengajuan baru.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredLeaves.map((lv) => {
            const st = LEAVE_STATUS_CONFIG[lv.status];
            const StatusIcon = st.icon;
            const days = calcDaySpan(lv.startDate, lv.endDate);

            return (
              <div
                key={lv.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                        LEAVE_TYPE_STYLE[lv.type]
                      }`}
                    >
                      {lv.type}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">
                      {days} hari
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${st.badge}`}
                  >
                    <StatusIcon className="w-3 h-3" />
                    {st.label}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <CalendarRange className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  <span>
                    {formatDateId(lv.startDate)}
                    {lv.startDate.slice(0, 10) !== lv.endDate.slice(0, 10) &&
                      ` — ${formatDateId(lv.endDate)}`}
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {lv.reason}
                </p>

                {lv.attachmentUrl && (
                  <a
                    href={lv.attachmentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-[11px] font-bold text-teal-800 transition"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    Lihat Lampiran Bukti
                  </a>
                )}

                {lv.reviewNote && (
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-[11px] text-slate-600">
                    <span className="font-bold text-slate-700">
                      Catatan Admin
                      {lv.reviewedBy?.name ? ` (${lv.reviewedBy.name})` : ""}:
                    </span>{" "}
                    {lv.reviewNote}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
