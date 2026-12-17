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
  CUTI: "bg-[#e6f7fa] text-[#007c92] border-[#bfeaf2]",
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
      {/* Header Gradient Serasi dengan Desain Cyan-Teal */}
      <div className="relative rounded-[1.75rem] bg-gradient-to-br from-[#006b7f]/95 via-[#009cb3]/92 to-[#20c5d8]/92 backdrop-blur-xl border border-white/30 text-white p-5 overflow-hidden shadow-[0_16px_40px_rgba(0,118,138,0.24)] space-y-4">
        <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-[#67e8f9]/25 blur-2xl pointer-events-none" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none" />

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-cyan-100/85 uppercase tracking-wider">
              Layanan Karyawan
            </p>
            <h1 className="text-xl font-extrabold tracking-tight mt-0.5">
              Izin, Sakit &amp; Cuti
            </h1>
            <p className="text-xs text-cyan-50/90 mt-0.5">
              Ajukan ketidakhadiran &amp; pantau status persetujuan
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-white/95 hover:bg-white active:scale-[0.98] text-[#006b7f] text-xs font-bold shadow-md transition"
          >
            {showForm ? (
              <>
                <X className="w-3.5 h-3.5" />
                Tutup
              </>
            ) : (
              <>
                <FilePlus2 className="w-3.5 h-3.5 text-[#008fa6]" />
                Ajukan
              </>
            )}
          </button>
        </div>

        {/* Ringkasan Status Pengajuan */}
        <div className="relative z-10 grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-white/15 backdrop-blur-xs border border-white/15 px-3 py-2 text-center">
            <p className="text-base font-extrabold text-amber-200">
              {counts.pending}
            </p>
            <p className="text-[10px] text-cyan-50/90 font-medium">Menunggu</p>
          </div>
          <div className="rounded-2xl bg-white/15 backdrop-blur-xs border border-white/15 px-3 py-2 text-center">
            <p className="text-base font-extrabold text-emerald-200">
              {counts.approved}
            </p>
            <p className="text-[10px] text-cyan-50/90 font-medium">Disetujui</p>
          </div>
          <div className="rounded-2xl bg-white/15 backdrop-blur-xs border border-white/15 px-3 py-2 text-center">
            <p className="text-base font-extrabold text-rose-200">
              {counts.rejected}
            </p>
            <p className="text-[10px] text-cyan-50/90 font-medium">Ditolak</p>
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
          showForm
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0 !mt-0"
        }`}
      >
        <div className="overflow-hidden">
          <form
            onSubmit={handleSubmit}
            className="glass-card rounded-3xl p-4 space-y-4"
          >
            <div>
              <label className="block text-xs font-bold text-[#0f2a33] mb-2">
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
                        ? "bg-[#0a5e70] text-white border-[#0a5e70] shadow-sm"
                        : "bg-white/60 text-[#567079] border-white/80 hover:bg-white"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#0f2a33] mb-1.5">
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                  tabIndex={showForm ? 0 : -1}
                  className="w-full rounded-xl border border-white/80 bg-white/60 px-3 py-2.5 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/20 focus:border-[#008fa6] focus:bg-white transition"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0f2a33] mb-1.5">
                  Tanggal Selesai
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                  tabIndex={showForm ? 0 : -1}
                  className="w-full rounded-xl border border-white/80 bg-white/60 px-3 py-2.5 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/20 focus:border-[#008fa6] focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0f2a33] mb-1.5">
                Alasan / Keterangan
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                tabIndex={showForm ? 0 : -1}
                placeholder="Tuliskan alasan ketidakhadiran secara jelas..."
                className="w-full rounded-xl border border-white/80 bg-white/60 p-3 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/20 focus:border-[#008fa6] focus:bg-white transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0f2a33] mb-1.5">
                Lampiran Bukti / Surat Dokter (Opsional)
              </label>
              <label className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-[#9edbe6] bg-white/60 hover:border-[#008fa6] px-3.5 py-3 cursor-pointer transition">
                <span className="flex items-center gap-2 text-xs text-[#567079] truncate">
                  <Upload className="w-4 h-4 text-[#008fa6] shrink-0" />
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
              className="w-full py-3.5 rounded-full bg-[#0a5e70] hover:bg-[#074857] active:scale-[0.99] text-white text-xs font-bold shadow-lg shadow-[#0a5e70]/20 flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {submitting ? "Mengirim..." : "Kirim Pengajuan"}
            </button>
          </form>
        </div>
      </div>

      {/* Filter Status Pengajuan (Segmented Glass Bar) */}
      <div className="grid grid-cols-4 gap-1 glass-card p-1 rounded-full">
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
            className={`py-2 rounded-full text-xs font-bold text-center transition ${
              filterStatus === tab.key
                ? "bg-[#0a5e70] text-white shadow-sm"
                : "text-[#567079] hover:text-[#0f2a33] hover:bg-white/60"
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
        <div className="glass-card rounded-3xl p-8 text-center text-xs text-slate-500">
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
                className="glass-card rounded-3xl p-4 space-y-2.5"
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

                <div className="flex items-center gap-1.5 text-xs font-bold text-[#0f2a33]">
                  <CalendarRange className="w-3.5 h-3.5 text-[#008fa6] shrink-0" />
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#e6f7fa] hover:bg-[#d2f1f7] text-[11px] font-bold text-[#007c92] transition"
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
