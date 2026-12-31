"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  X,
} from "lucide-react";
import {
  calculateWorkMinutes,
  formatDuration,
  formatTimeWib,
  getWibDateString,
} from "@/lib/time";
import { getHolidayLabel } from "@/lib/holidays";

interface AttendanceRecord {
  id: number;
  date: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  checkInDistance: number | null;
  checkOutDistance: number | null;
  checkInPhoto: string | null;
  checkOutPhoto: string | null;
  dinasStage?: string;
  midCheckOutTime?: string | null;
  midCheckOutPhoto?: string | null;
  dinasCheckInTime?: string | null;
  dinasCheckInPhoto?: string | null;
  dinasCheckInNotes?: string | null;
  status: string;
  notes: string | null;
  site: { name: string };
  shift: { name: string; startTime: string; endTime: string } | null;
  logbook?: {
    id: number;
    workActivity: string;
    submittedAt: string;
    photos: Array<{
      id: number;
      fileUrl: string;
      originalSizeBytes: number;
      compressedSizeBytes: number;
    }>;
  } | null;
}

const DAY_LABELS = ["MIN", "SEN", "SEL", "RAB", "KAM", "JUM", "SAB"];

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const STATUS_STYLE: Record<
  string,
  { badge: string; dot: string; label: string }
> = {
  HADIR: {
    badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
    dot: "bg-emerald-500",
    label: "Masuk (Tepat Waktu)",
  },
  TERLAMBAT: {
    badge: "bg-amber-100 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
    label: "Masuk (Terlambat)",
  },
  IZIN: {
    badge: "bg-sky-100 text-sky-800 border-sky-200",
    dot: "bg-sky-500",
    label: "Izin",
  },
  SAKIT: {
    badge: "bg-orange-100 text-orange-800 border-orange-200",
    dot: "bg-orange-500",
    label: "Sakit",
  },
  CUTI: {
    badge: "bg-indigo-100 text-indigo-800 border-indigo-200",
    dot: "bg-indigo-500",
    label: "Cuti",
  },
  LIBUR: {
    badge: "bg-rose-100 text-rose-800 border-rose-200",
    dot: "bg-rose-400",
    label: "Libur",
  },
  ALPHA: {
    badge: "bg-slate-200 text-slate-700 border-slate-300",
    dot: "bg-slate-400",
    label: "Tanpa Keterangan",
  },
};

function toYmd(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export default function MobileHistoryPage() {
  const todayStr = useMemo(() => getWibDateString(new Date()), []);
  const [month, setMonth] = useState(() => todayStr.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(() => todayStr);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [shiftName, setShiftName] = useState<string | null>(null);
  const [positionName, setPositionName] = useState<string | null>(null);
  const [offDays, setOffDays] = useState<string | null>(null);
  const [holidayMap, setHolidayMap] = useState<Record<string, string> | undefined>(
    undefined
  );
  const [loading, setLoading] = useState(true);
  const [zoomPhoto, setZoomPhoto] = useState<{
    url: string;
    title: string;
  } | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/employee/history?month=${month}`)
      .then((res) => res.json())
      .then((json) => {
        if (json.records) setRecords(json.records);
        if (json.shiftName !== undefined) setShiftName(json.shiftName);
        if (json.positionName !== undefined) setPositionName(json.positionName);
        if (json.offDays !== undefined) setOffDays(json.offDays);
        if (json.holidayMap) setHolidayMap(json.holidayMap);
      })
      .finally(() => setLoading(false));
  }, [month]);

  const [year, monthNum] = month.split("-").map(Number);
  const monthIdx = monthNum - 1;

  // Map tanggal YYYY-MM-DD -> AttendanceRecord
  const recordByDate = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const rec of records) {
      map.set(rec.date.slice(0, 10), rec);
    }
    return map;
  }, [records]);

  // Bangun grid kalender lengkap (Minggu..Sabtu, termasuk hari bulan sebelumnya/berikutnya yang pudar)
  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(Date.UTC(year, monthIdx, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
    const daysInPrevMonth = new Date(Date.UTC(year, monthIdx, 0)).getUTCDate();

    const cells: Array<{
      dateStr: string;
      dayNumber: number;
      dayOfWeek: number;
      inCurrentMonth: boolean;
    }> = [];

    // Leading days from previous month
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const prevM = monthIdx === 0 ? 11 : monthIdx - 1;
      const prevY = monthIdx === 0 ? year - 1 : year;
      const dow = new Date(Date.UTC(prevY, prevM, d)).getUTCDay();
      cells.push({
        dateStr: toYmd(prevY, prevM, d),
        dayNumber: d,
        dayOfWeek: dow,
        inCurrentMonth: false,
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const dow = new Date(Date.UTC(year, monthIdx, d)).getUTCDay();
      cells.push({
        dateStr: toYmd(year, monthIdx, d),
        dayNumber: d,
        dayOfWeek: dow,
        inCurrentMonth: true,
      });
    }

    // Trailing days from next month agar baris kalender rapi kelipatan 7
    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const needed = 7 - remainder;
      const nextM = monthIdx === 11 ? 0 : monthIdx + 1;
      const nextY = monthIdx === 11 ? year + 1 : year;
      for (let d = 1; d <= needed; d++) {
        const dow = new Date(Date.UTC(nextY, nextM, d)).getUTCDay();
        cells.push({
          dateStr: toYmd(nextY, nextM, d),
          dayNumber: d,
          dayOfWeek: dow,
          inCurrentMonth: false,
        });
      }
    }

    return cells;
  }, [year, monthIdx]);

  // Hitung ringkasan bulan berjalan
  const summary = useMemo(() => {
    let masuk = 0;
    let izinSakit = 0;
    let cuti = 0;
    let libur = 0;

    for (const cell of calendarDays) {
      if (!cell.inCurrentMonth) continue;
      const rec = recordByDate.get(cell.dateStr);
      if (rec) {
        if (rec.status === "HADIR" || rec.status === "TERLAMBAT") masuk++;
        else if (rec.status === "IZIN" || rec.status === "SAKIT") izinSakit++;
        else if (rec.status === "CUTI") cuti++;
        else if (rec.status === "LIBUR") libur++;
      } else if (
        getHolidayLabel(
          cell.dateStr,
          cell.dayOfWeek,
          shiftName,
          offDays,
          positionName,
          holidayMap
        )
      ) {
        libur++;
      }
    }

    return { masuk, izinSakit, cuti, libur };
  }, [calendarDays, recordByDate, shiftName, offDays, positionName, holidayMap]);

  function stepMonth(delta: number) {
    const d = new Date(Date.UTC(year, monthIdx + delta, 1));
    const newMonth = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    setMonth(newMonth);
    setSelectedDate(`${newMonth}-01`);
  }

  function handleMonthInput(val: string) {
    if (!val) return;
    setMonth(val);
    setSelectedDate(val === todayStr.slice(0, 7) ? todayStr : `${val}-01`);
  }

  function handleYearChange(newYear: number) {
    const newMonth = `${newYear}-${String(monthNum).padStart(2, "0")}`;
    setMonth(newMonth);
    setSelectedDate(
      newMonth === todayStr.slice(0, 7) ? todayStr : `${newMonth}-01`
    );
  }

  const baseYear = Number(todayStr.slice(0, 4));
  const yearOptions = Array.from(
    new Set([baseYear - 2, baseYear - 1, baseYear, baseYear + 1, baseYear + 2, year])
  ).sort((a, b) => a - b);

  // Detail tanggal yang sedang dipilih
  const selectedParts = selectedDate.split("-").map(Number);
  const selectedUtc = new Date(
    Date.UTC(selectedParts[0], selectedParts[1] - 1, selectedParts[2])
  );
  const selectedDow = selectedUtc.getUTCDay();
  const selectedRecord = recordByDate.get(selectedDate) ?? null;
  const overnightCheckoutForSelectedDate = useMemo(() => {
    return (
      records.find(
        (r) =>
          r.checkOutTime &&
          r.date.slice(0, 10) !== selectedDate &&
          getWibDateString(new Date(r.checkOutTime)) === selectedDate
      ) ?? null
    );
  }, [records, selectedDate]);
  const selectedHoliday = getHolidayLabel(
    selectedDate,
    selectedDow,
    shiftName,
    offDays,
    positionName,
    holidayMap
  );

  const selectedFullLabel = selectedUtc.toLocaleDateString("id-ID", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const selectedShortHeader = `${selectedParts[2]} ${MONTH_NAMES[selectedParts[1] - 1]} ${selectedParts[0]}`;

  return (
    <div className="px-4 pt-5 pb-4 space-y-4">
      {/* Header Atas ala Referensi */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-[#0f2a33] tracking-tight">
            {selectedShortHeader}
          </h1>
          <p className="text-xs text-[#567079] mt-0.5">
            Riwayat Kehadiran &bull; {MONTH_NAMES[monthIdx]} {year}
          </p>
        </div>

        {/* Dropdown Pilih Tahun */}
        <div className="relative shrink-0">
          <select
            value={year}
            onChange={(e) => handleYearChange(Number(e.target.value))}
            aria-label="Pilih tahun"
            className="appearance-none rounded-2xl glass-card pl-3.5 pr-8 py-2 text-xs font-bold text-[#0f2a33] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#008fa6]/20"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-[#008fa6] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* Navigasi Periode Bulan */}
      <div className="flex items-center justify-between gap-2 glass-card rounded-2xl px-3 py-2">
        <button
          type="button"
          onClick={() => stepMonth(-1)}
          aria-label="Bulan sebelumnya"
          className="w-8 h-8 rounded-xl bg-white/60 hover:bg-white flex items-center justify-center text-[#0f2a33] transition"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <label className="relative inline-flex items-center gap-2 px-3 py-1 rounded-xl hover:bg-white/60 cursor-pointer text-xs font-bold text-[#0f2a33]">
          <CalendarIcon className="w-3.5 h-3.5 text-[#008fa6]" />
          <span>
            {MONTH_NAMES[monthIdx]} {year}
          </span>
          <input
            type="month"
            value={month}
            onChange={(e) => handleMonthInput(e.target.value)}
            aria-label="Pilih periode bulan"
            className="absolute inset-0 opacity-0 cursor-pointer"
          />
        </label>

        <button
          type="button"
          onClick={() => stepMonth(1)}
          aria-label="Bulan berikutnya"
          className="w-8 h-8 rounded-xl bg-white/60 hover:bg-white flex items-center justify-center text-[#0f2a33] transition"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Kartu Kalender Frosted Glass */}
      <div className="rounded-[1.75rem] glass-card p-4">
        {/* Header Nama Hari */}
        <div className="grid grid-cols-7 mb-2">
          {DAY_LABELS.map((day, idx) => (
            <div
              key={day}
              className={`text-center text-[10px] font-bold tracking-wider ${
                idx === 0 ? "text-rose-400" : "text-slate-400"
              }`}
            >
              {day}
            </div>
          ))}
        </div>

        {/* Grid Tanggal */}
        {loading ? (
          <div className="h-60 rounded-2xl bg-slate-100 animate-pulse" />
        ) : (
          <div className="grid grid-cols-7 gap-y-1.5">
            {calendarDays.map((cell) => {
              const rec = cell.inCurrentMonth
                ? recordByDate.get(cell.dateStr)
                : undefined;
              const holiday = cell.inCurrentMonth
                ? getHolidayLabel(
                    cell.dateStr,
                    cell.dayOfWeek,
                    shiftName,
                    offDays,
                    positionName,
                    holidayMap
                  )
                : null;
              const isSelected =
                cell.inCurrentMonth && cell.dateStr === selectedDate;
              const isToday = cell.inCurrentMonth && cell.dateStr === todayStr;

              // Tentukan warna titik indikator di bawah angka tanggal
              let dotColor: string | null = null;
              if (rec) {
                dotColor = STATUS_STYLE[rec.status]?.dot ?? "bg-slate-400";
              } else if (holiday) {
                dotColor = "bg-rose-400";
              }

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  disabled={!cell.inCurrentMonth}
                  onClick={() => setSelectedDate(cell.dateStr)}
                  className={`h-11 rounded-2xl flex flex-col items-center justify-center relative transition ${
                    !cell.inCurrentMonth
                      ? "text-slate-300 cursor-default"
                      : isSelected
                        ? "bg-[#0a5e70] text-white shadow-md shadow-[#0a5e70]/30 font-bold"
                        : isToday
                          ? "bg-[#e6f7fa] text-[#007c92] font-bold ring-1 ring-[#a5e3ee]"
                          : holiday && !rec
                            ? "text-rose-500 font-semibold hover:bg-rose-50/70"
                            : "text-[#0f2a33] font-medium hover:bg-white/80"
                  }`}
                >
                  <span className="text-sm leading-none">{cell.dayNumber}</span>

                  {/* Dot Indikator di bawah tanggal */}
                  <span className="mt-1 h-1.5 flex items-center justify-center">
                    {dotColor && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${dotColor} ${
                          isSelected ? "ring-2 ring-white" : ""
                        }`}
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Legenda Warna Titik */}
        <div className="mt-3 pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 text-[10px] font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Masuk
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            Terlambat
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-sky-500" />
            Izin
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-indigo-500" />
            Cuti
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-400" />
            Libur
          </span>
        </div>
      </div>

      {/* Ringkasan Angka Bulan Ini */}
      <div className="grid grid-cols-4 gap-2">
        <div className="glass-card rounded-2xl p-2.5 text-center">
          <p className="text-lg font-extrabold text-[#008fa6]">
            {summary.masuk}
          </p>
          <p className="text-[10px] font-semibold text-[#567079]">Masuk</p>
        </div>
        <div className="glass-card rounded-2xl p-2.5 text-center">
          <p className="text-lg font-extrabold text-sky-600">
            {summary.izinSakit}
          </p>
          <p className="text-[10px] font-semibold text-[#567079]">Izin/Sakit</p>
        </div>
        <div className="glass-card rounded-2xl p-2.5 text-center">
          <p className="text-lg font-extrabold text-indigo-600">
            {summary.cuti}
          </p>
          <p className="text-[10px] font-semibold text-[#567079]">Cuti</p>
        </div>
        <div className="glass-card rounded-2xl p-2.5 text-center">
          <p className="text-lg font-extrabold text-rose-500">
            {summary.libur}
          </p>
          <p className="text-[10px] font-semibold text-[#567079]">Libur</p>
        </div>
      </div>

      {/* Kartu Detail Tanggal Terpilih */}
      <div className="glass-card rounded-3xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold text-[#567079] uppercase tracking-wider">
              Detail Tanggal
            </p>
            <h2 className="text-sm font-bold text-[#0f2a33] capitalize mt-0.5">
              {selectedFullLabel}
            </h2>
          </div>

          {selectedRecord ? (
            <span
              className={`text-[11px] font-bold px-2.5 py-1 rounded-full border shrink-0 ${
                STATUS_STYLE[selectedRecord.status]?.badge ||
                "bg-slate-100 text-slate-700 border-slate-200"
              }`}
            >
              {STATUS_STYLE[selectedRecord.status]?.label ||
                selectedRecord.status}
            </span>
          ) : selectedHoliday ? (
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full border bg-rose-50 text-rose-700 border-rose-200 shrink-0">
              Libur
            </span>
          ) : overnightCheckoutForSelectedDate ? (
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full border bg-indigo-50 text-indigo-700 border-indigo-200 shrink-0">
              Lepas Piket Malam
            </span>
          ) : (
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 shrink-0">
              Tidak Ada Catatan
            </span>
          )}
        </div>

        {!selectedRecord && overnightCheckoutForSelectedDate && (
          <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-2 text-xs text-indigo-950">
            <strong>Pulang Shift Malam Kemarin:</strong> Anda menyelesaikan
            dinas {overnightCheckoutForSelectedDate.shift?.name ?? "Shift Malam"}{" "}
            (masuk{" "}
            {formatTimeWib(overnightCheckoutForSelectedDate.checkInTime)} &rarr;
            pulang pagi ini{" "}
            {formatTimeWib(overnightCheckoutForSelectedDate.checkOutTime)} WIB).
          </div>
        )}

        {selectedRecord ? (
          <>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-100">
                <p className="text-[10px] text-slate-500 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Masuk
                </p>
                <p className="text-sm font-bold font-mono text-slate-900 mt-0.5">
                  {formatTimeWib(selectedRecord.checkInTime)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-100">
                <p className="text-[10px] text-slate-500 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Pulang
                </p>
                <p className="text-sm font-bold font-mono text-slate-900 mt-0.5">
                  {formatTimeWib(selectedRecord.checkOutTime)}
                </p>
                {selectedRecord.checkOutTime &&
                  getWibDateString(new Date(selectedRecord.checkOutTime)) !==
                    selectedRecord.date.slice(0, 10) && (
                    <p className="text-[9px] font-bold text-indigo-700 mt-0.5">
                      +1 hari
                    </p>
                  )}
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-100">
                <p className="text-[10px] text-slate-500">Durasi</p>
                <p className="text-sm font-bold text-teal-700 mt-0.5">
                  {formatDuration(
                    calculateWorkMinutes(
                      selectedRecord.checkInTime,
                      selectedRecord.checkOutTime
                    )
                  )}
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-600 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <span>
                {selectedRecord.site.name}
                {selectedRecord.shift ? ` • ${selectedRecord.shift.name}` : ""}
                {selectedRecord.checkInDistance !== null
                  ? ` (${selectedRecord.checkInDistance} m)`
                  : ""}
              </span>
            </div>

            {selectedRecord.dinasStage &&
              selectedRecord.dinasStage !== "NONE" && (
                <div className="rounded-xl bg-[#eef8fb] border border-[#bfeaf2] p-2.5 text-xs text-[#006b7f] space-y-1">
                  <p className="font-bold">
                    Riwayat Dinas Lanjutan (
                    {selectedRecord.dinasStage === "ACTIVE"
                      ? "Sedang Dinas"
                      : "Selesai"}
                    )
                  </p>
                  <p className="text-[11px]">
                    Pulang Sementara:{" "}
                    <strong>
                      {formatTimeWib(selectedRecord.midCheckOutTime)} WIB
                    </strong>{" "}
                    &bull; Masuk Dinas:{" "}
                    <strong>
                      {formatTimeWib(selectedRecord.dinasCheckInTime)} WIB
                    </strong>
                  </p>
                  {selectedRecord.dinasCheckInNotes && (
                    <p className="text-[11px] text-[#0f2a33]">
                      {selectedRecord.dinasCheckInNotes}
                    </p>
                  )}
                </div>
              )}

            {selectedRecord.notes && (
              <div className="rounded-xl bg-amber-50 border border-amber-100 p-2.5 text-xs text-amber-900">
                <strong>Catatan:</strong> {selectedRecord.notes}
              </div>
            )}

            {selectedRecord.logbook && (
              <div className="rounded-2xl bg-[#eef8fb] border border-[#bfeaf2] p-3 text-xs space-y-2 min-w-0 overflow-hidden">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[#006b7f]">
                    Logbook Pekerjaan Hari Ini
                  </strong>
                  <span className="text-[10px] font-semibold text-[#567079]">
                    {selectedRecord.logbook.photos.length} foto
                  </span>
                </div>
                <p className="text-[#0f2a33] whitespace-pre-line break-words [overflow-wrap:anywhere] leading-relaxed">
                  {selectedRecord.logbook.workActivity}
                </p>
                {selectedRecord.logbook.photos.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {selectedRecord.logbook.photos.map((lp, idx) => (
                      <button
                        key={`hist-lp-${lp.id}`}
                        type="button"
                        onClick={() =>
                          setZoomPhoto({
                            url: lp.fileUrl,
                            title: `Foto Logbook #${idx + 1} (${selectedShortHeader})`,
                          })
                        }
                        className="aspect-square rounded-xl overflow-hidden border border-[#bfeaf2] bg-white hover:opacity-90 transition"
                      >
                        <img
                          src={lp.fileUrl}
                          alt={`Logbook ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {(selectedRecord.checkInPhoto ||
              selectedRecord.midCheckOutPhoto ||
              selectedRecord.dinasCheckInPhoto ||
              selectedRecord.checkOutPhoto) && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                {selectedRecord.checkInPhoto && (
                  <button
                    type="button"
                    onClick={() =>
                      setZoomPhoto({
                        url: selectedRecord.checkInPhoto!,
                        title: `Foto Masuk (${selectedShortHeader})`,
                      })
                    }
                    className="text-left group"
                  >
                    <p className="text-[10px] font-semibold text-slate-500 mb-1">
                      Foto Masuk
                    </p>
                    <img
                      src={selectedRecord.checkInPhoto}
                      alt="Foto Masuk"
                      className="w-full aspect-[4/3] object-cover rounded-xl border border-slate-200 group-hover:opacity-90 transition"
                    />
                  </button>
                )}
                {selectedRecord.midCheckOutPhoto && (
                  <button
                    type="button"
                    onClick={() =>
                      setZoomPhoto({
                        url: selectedRecord.midCheckOutPhoto!,
                        title: `Foto Pulang Sementara (${selectedShortHeader})`,
                      })
                    }
                    className="text-left group"
                  >
                    <p className="text-[10px] font-semibold text-slate-500 mb-1">
                      Pulang Sementara
                    </p>
                    <img
                      src={selectedRecord.midCheckOutPhoto}
                      alt="Foto Pulang Sementara"
                      className="w-full aspect-[4/3] object-cover rounded-xl border border-slate-200 group-hover:opacity-90 transition"
                    />
                  </button>
                )}
                {selectedRecord.dinasCheckInPhoto && (
                  <button
                    type="button"
                    onClick={() =>
                      setZoomPhoto({
                        url: selectedRecord.dinasCheckInPhoto!,
                        title: `Foto Masuk Dinas (${selectedShortHeader})`,
                      })
                    }
                    className="text-left group"
                  >
                    <p className="text-[10px] font-semibold text-slate-500 mb-1">
                      Masuk Dinas
                    </p>
                    <img
                      src={selectedRecord.dinasCheckInPhoto}
                      alt="Foto Masuk Dinas"
                      className="w-full aspect-[4/3] object-cover rounded-xl border border-slate-200 group-hover:opacity-90 transition"
                    />
                  </button>
                )}
                {selectedRecord.checkOutPhoto && (
                  <button
                    type="button"
                    onClick={() =>
                      setZoomPhoto({
                        url: selectedRecord.checkOutPhoto!,
                        title: `Foto Pulang (${selectedShortHeader})`,
                      })
                    }
                    className="text-left group"
                  >
                    <p className="text-[10px] font-semibold text-slate-500 mb-1">
                      Foto Pulang
                    </p>
                    <img
                      src={selectedRecord.checkOutPhoto}
                      alt="Foto Pulang"
                      className="w-full aspect-[4/3] object-cover rounded-xl border border-slate-200 group-hover:opacity-90 transition"
                    />
                  </button>
                )}
              </div>
            )}
          </>
        ) : selectedHoliday ? (
          <div className="rounded-xl bg-rose-50/70 border border-rose-100 p-3 text-xs text-rose-800">
            <strong>Keterangan:</strong> {selectedHoliday}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Tidak ada data absensi, izin, atau cuti pada tanggal ini.
          </p>
        )}
      </div>

      {/* Modal Preview Foto */}
      {zoomPhoto && (
        <div
          onClick={() => setZoomPhoto(null)}
          className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-[380px] w-full p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-800">
                {zoomPhoto.title}
              </p>
              <button
                type="button"
                onClick={() => setZoomPhoto(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={zoomPhoto.url}
              alt={zoomPhoto.title}
              className="w-full rounded-2xl object-cover"
            />
          </div>
        </div>
      )}
    </div>
  );
}
