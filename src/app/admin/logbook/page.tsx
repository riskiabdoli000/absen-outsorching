"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Eye,
  Image as ImageIcon,
  RefreshCw,
  Search,
  X,
  ZoomIn,
} from "lucide-react";
import { getAvatarImage } from "@/lib/avatar";
import { formatBytesLabel } from "@/lib/image-compress";
import { formatDateId, formatTimeWib, getWibDateString } from "@/lib/time";

interface LogbookPhotoRow {
  id: number;
  fileUrl: string;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  sortOrder: number;
}

interface LogbookRow {
  id: number;
  attendanceId: number;
  workActivity: string;
  submittedAt: string;
  updatedAt: string;
  user: {
    id: number;
    nik: string;
    name: string;
    gender: "LAKI_LAKI" | "PEREMPUAN" | null;
    avatarUrl?: string | null;
    position: { id: number; name: string } | null;
  };
  attendance: {
    id: number;
    date: string;
    checkInTime: string | null;
    checkOutTime: string | null;
    status: string;
    isWfh: boolean;
    isOutsideRadius: boolean;
    site: { id: number; name: string };
    shift: { id: number; name: string } | null;
  };
  photos: LogbookPhotoRow[];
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

export default function AdminLogbookPage() {
  const today = getWibDateString(new Date());
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [positionId, setPositionId] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<LogbookRow[]>([]);
  const [positions, setPositions] = useState<OptionItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState({
    total: 0,
    withPhotos: 0,
    pendingCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selected, setSelected] = useState<LogbookRow | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    src: string;
    title: string;
    subtitle: string;
  } | null>(null);

  const loadData = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      try {
        const qs = new URLSearchParams({
          startDate,
          endDate,
          positionId,
          search,
          page: String(page),
          limit: String(PAGE_SIZE),
        });
        const res = await fetch(`/api/admin/logbooks?${qs.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (json.logbooks) setRows(json.logbooks);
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
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [startDate, endDate, positionId, search, page]
  );

  useEffect(() => {
    fetch("/api/admin/positions", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.positions) setPositions(json.positions);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const startIndex = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(totalCount, page * PAGE_SIZE);
  const pageNumbers = getPageNumbers(page, totalPages);

  return (
    <div className="space-y-6 pb-6">
      {/* Hero Summary Banner (Solid Cyan-Teal) */}
      <section className="animate-admin-up relative rounded-[1.75rem] bg-[#007c92] border border-[#00687a] text-white overflow-hidden shadow-md p-6 lg:p-7">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#00687a] border border-white/20 px-3 py-1 rounded-full text-cyan-50">
              <ClipboardList className="w-3.5 h-3.5" />
              Laporan Aktivitas Kerja Harian
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight">
              Logbook Harian Karyawan
            </h1>
            <p className="text-xs sm:text-sm text-cyan-50/90 leading-relaxed">
              Pantau catatan pekerjaan harian serta dokumentasi foto terkompresi
              yang diisi karyawan outsourcing sebelum melakukan absen pulang.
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
                Total Logbook
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {summary.total}
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[96px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Dengan Foto
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {summary.withPhotos}
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[96px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Belum Isi
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {summary.pendingCount}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section
        style={{ animationDelay: "80ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-4 lg:p-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
      >
        <div>
          <label className="block font-bold text-[#0f2a33] mb-1">
            Dari Tanggal
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
          />
        </div>
        <div>
          <label className="block font-bold text-[#0f2a33] mb-1">
            Sampai Tanggal
          </label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
          />
        </div>
        <div>
          <label className="block font-bold text-[#0f2a33] mb-1">Jabatan</label>
          <select
            value={positionId}
            onChange={(e) => {
              setPositionId(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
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
          <label className="block font-bold text-[#0f2a33] mb-1">
            Cari Nama / NIK
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#567079] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Ketik nama/NIK..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-2xl border border-[#bfeaf2] bg-white pl-9 pr-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
            />
          </div>
        </div>
      </section>

      {/* Tabel Logbook */}
      <section
        style={{ animationDelay: "140ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#e4f2f6] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#0f2a33]">
              Daftar Logbook Pekerjaan Karyawan
            </h2>
            <p className="text-[11px] text-[#567079]">
              Klik thumbnail foto untuk memperbesar atau klik Detail untuk
              membaca uraian lengkap
            </p>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]">
            {totalCount} Logbook Ditemukan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#eef8fb] text-[#0f2a33] text-[11px] uppercase tracking-wider">
              <tr>
                <th className="text-left px-4 py-3.5 font-bold">Tanggal</th>
                <th className="text-left px-4 py-3.5 font-bold">Karyawan</th>
                <th className="text-left px-4 py-3.5 font-bold">
                  Jabatan &amp; Shift
                </th>
                <th className="text-left px-4 py-3.5 font-bold min-w-[260px]">
                  Pekerjaan Hari Ini
                </th>
                <th className="text-center px-3 py-3.5 font-bold">
                  Lampiran Foto
                </th>
                <th className="text-center px-4 py-3.5 font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef6f8]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#567079]">
                    Memuat data logbook...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#567079]">
                    Belum ada logbook pekerjaan pada periode/filter yang dipilih.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr
                    key={r.id}
                    className="hover:bg-[#f4fafc] transition-colors align-middle"
                  >
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <p className="font-bold text-[#0f2a33]">
                        {formatDateId(r.attendance.date)}
                      </p>
                      <p className="text-[10px] font-mono text-[#567079] inline-flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3 text-[#008fa6]" />
                        Disimpan {formatTimeWib(r.updatedAt)} WIB
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-white border border-[#bfeaf2] overflow-hidden shrink-0">
                          <img
                            src={getAvatarImage(
                              r.user.position?.name,
                              r.user.gender,
                              r.user.avatarUrl
                            )}
                            alt={r.user.name}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-extrabold text-[#0f2a33] truncate">
                            {r.user.name}
                          </p>
                          <p className="text-[11px] font-mono text-[#567079]">
                            {r.user.nik}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <p className="font-bold text-[#007c92]">
                        {r.user.position?.name ?? "-"}
                      </p>
                      <p className="text-[11px] text-[#567079]">
                        {r.attendance.shift?.name ?? "-"} &bull;{" "}
                        {formatTimeWib(r.attendance.checkInTime)} &rarr;{" "}
                        {formatTimeWib(r.attendance.checkOutTime)}
                      </p>
                    </td>

                    <td className="px-4 py-3.5 max-w-[340px]">
                      <p className="text-[#0f2a33] line-clamp-3 break-words [overflow-wrap:anywhere] leading-relaxed">
                        {r.workActivity}
                      </p>
                    </td>

                    <td className="px-3 py-3 text-center">
                      {r.photos.length === 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-semibold">
                          <ImageIcon className="w-3 h-3" />
                          Tanpa Foto
                        </span>
                      ) : (
                        <div className="flex items-center justify-center gap-1.5">
                          {r.photos.map((p, idx) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() =>
                                setLightboxPhoto({
                                  src: p.fileUrl,
                                  title: `Lampiran Logbook #${idx + 1} • ${r.user.name}`,
                                  subtitle: `${formatDateId(r.attendance.date)} • ${formatBytesLabel(p.originalSizeBytes)} -> ${formatBytesLabel(p.compressedSizeBytes)}`,
                                })
                              }
                              title={`Klik perbesar (${formatBytesLabel(p.originalSizeBytes)} -> ${formatBytesLabel(p.compressedSizeBytes)})`}
                              className="group relative w-12 h-12 rounded-xl overflow-hidden border border-[#bfeaf2] bg-white shrink-0"
                            >
                              <img
                                src={p.fileUrl}
                                alt={`Lampiran ${idx + 1}`}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                              <span className="absolute inset-0 bg-[#0b2830]/0 group-hover:bg-[#0b2830]/35 flex items-center justify-center transition-colors">
                                <ZoomIn className="w-3.5 h-3.5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => setSelected(r)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#e6f7fa] hover:bg-[#cfeef5] text-[#006b7f] border border-[#bfeaf2] font-bold transition"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Detail
                      </button>
                    </td>
                  </tr>
                ))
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
                      key={`pg-${item}`}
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

      {/* Modal Detail Logbook */}
      {selected && (
        <div
          onClick={() => setSelected(null)}
          className="fixed inset-0 z-50 bg-[#0b2830]/60 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-admin-up bg-white border border-[#d4ecf2] rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-[#0f2a33]">
                  Detail Logbook &bull; {selected.user.name}
                </h3>
                <p className="text-[11px] text-[#567079] mt-0.5">
                  {selected.user.position?.name ?? "-"} &bull;{" "}
                  {formatDateId(selected.attendance.date)} &bull; Masuk{" "}
                  {formatTimeWib(selected.attendance.checkInTime)} &rarr; Pulang{" "}
                  {formatTimeWib(selected.attendance.checkOutTime)}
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

            <div className="rounded-2xl bg-[#f4fafc] border border-[#dceff4] p-4 space-y-1.5 min-w-0 overflow-hidden">
              <p className="text-[11px] font-extrabold text-[#006b7f] uppercase tracking-wider">
                Pekerjaan Hari Ini
              </p>
              <p className="text-xs text-[#0f2a33] whitespace-pre-line break-words [overflow-wrap:anywhere] leading-relaxed">
                {selected.workActivity}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-extrabold text-[#006b7f] uppercase tracking-wider">
                Lampiran Foto ({selected.photos.length}/3)
              </p>
              {selected.photos.length === 0 ? (
                <p className="text-[#567079] italic">
                  Tidak ada lampiran foto pada logbook ini.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {selected.photos.map((p, idx) => (
                    <button
                      key={`det-p-${p.id}`}
                      type="button"
                      onClick={() =>
                        setLightboxPhoto({
                          src: p.fileUrl,
                          title: `Lampiran #${idx + 1} • ${selected.user.name}`,
                          subtitle: `${formatDateId(selected.attendance.date)} • ${formatBytesLabel(p.originalSizeBytes)} -> ${formatBytesLabel(p.compressedSizeBytes)}`,
                        })
                      }
                      className="rounded-2xl border border-[#bfeaf2] overflow-hidden bg-white text-left hover:shadow-md transition"
                    >
                      <img
                        src={p.fileUrl}
                        alt={`Lampiran ${idx + 1}`}
                        className="w-full aspect-square object-cover"
                      />
                      <div className="px-2.5 py-1.5 bg-[#f4fafc] text-[10px] font-mono text-[#567079] text-center">
                        {formatBytesLabel(p.originalSizeBytes)} &rarr;{" "}
                        <strong className="text-[#007c92]">
                          {formatBytesLabel(p.compressedSizeBytes)}
                        </strong>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Zoom Foto */}
      {lightboxPhoto && (
        <div
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-[60] bg-[#0b2830]/85 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-2xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-[#d4ecf2]"
          >
            <div className="px-5 py-3.5 border-b border-[#e4f2f6] flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-extrabold text-[#0f2a33]">
                  {lightboxPhoto.title}
                </p>
                <p className="text-[11px] text-[#567079] font-mono">
                  {lightboxPhoto.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="p-2 rounded-full bg-white text-[#567079] hover:bg-[#e6f7fa] border border-[#bfeaf2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#0b2830] flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={lightboxPhoto.src}
                alt={lightboxPhoto.title}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
