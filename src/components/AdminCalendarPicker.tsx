"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

const WEEKDAY_LABELS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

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

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

interface AdminCalendarPickerProps {
  year: string;
  month: string; // "01".."12" or "all"
  day: string; // "01".."31" or "all"
  todayStr: string; // "YYYY-MM-DD"
  onSelectDate: (year: string, month: string, day: string) => void;
  onSelectAllDaysInMonth: () => void;
  fullWidth?: boolean;
  align?: "left" | "right";
}

export default function AdminCalendarPicker({
  year,
  month,
  day,
  todayStr,
  onSelectDate,
  onSelectAllDaysInMonth,
  fullWidth = false,
  align = "right",
}: AdminCalendarPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);

  const fallbackMonth = todayStr.slice(5, 7);
  const [viewYear, setViewYear] = useState<number>(() => Number(year) || 2026);
  const [viewMonthIdx, setViewMonthIdx] = useState<number>(() =>
    month !== "all" ? Number(month) - 1 : Number(fallbackMonth) - 1
  );

  // Sinkronkan tampilan kalender saat dropdown Tahun / Bulan berubah dari luar
  useEffect(() => {
    const yNum = Number(year);
    if (Number.isInteger(yNum)) setViewYear(yNum);
    if (month !== "all") {
      const mNum = Number(month);
      if (Number.isInteger(mNum) && mNum >= 1 && mNum <= 12) {
        setViewMonthIdx(mNum - 1);
      }
    }
  }, [year, month]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const selectedDateStr =
    month !== "all" && day !== "all" ? `${year}-${month}-${day}` : null;

  const calendarCells = useMemo(() => {
    // Gunakan Senin (0) .. Minggu (6) agar serasi dengan layout kalender modern
    const firstUtcDow = new Date(
      Date.UTC(viewYear, viewMonthIdx, 1)
    ).getUTCDay();
    const leadingCount = (firstUtcDow + 6) % 7;

    const daysInMonth = new Date(
      Date.UTC(viewYear, viewMonthIdx + 1, 0)
    ).getUTCDate();
    const daysInPrevMonth = new Date(
      Date.UTC(viewYear, viewMonthIdx, 0)
    ).getUTCDate();

    const cells: Array<{
      dateStr: string;
      yStr: string;
      mStr: string;
      dStr: string;
      dayNum: number;
      inCurrentMonth: boolean;
      isSunday: boolean;
    }> = [];

    // Tanggal akhir bulan sebelumnya
    for (let i = leadingCount - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const prevMIdx = viewMonthIdx === 0 ? 11 : viewMonthIdx - 1;
      const prevY = viewMonthIdx === 0 ? viewYear - 1 : viewYear;
      const yStr = String(prevY);
      const mStr = String(prevMIdx + 1).padStart(2, "0");
      const dStr = String(d).padStart(2, "0");
      const dow = new Date(Date.UTC(prevY, prevMIdx, d)).getUTCDay();
      cells.push({
        dateStr: `${yStr}-${mStr}-${dStr}`,
        yStr,
        mStr,
        dStr,
        dayNum: d,
        inCurrentMonth: false,
        isSunday: dow === 0,
      });
    }

    // Tanggal bulan aktif
    for (let d = 1; d <= daysInMonth; d++) {
      const yStr = String(viewYear);
      const mStr = String(viewMonthIdx + 1).padStart(2, "0");
      const dStr = String(d).padStart(2, "0");
      const dow = new Date(Date.UTC(viewYear, viewMonthIdx, d)).getUTCDay();
      cells.push({
        dateStr: `${yStr}-${mStr}-${dStr}`,
        yStr,
        mStr,
        dStr,
        dayNum: d,
        inCurrentMonth: true,
        isSunday: dow === 0,
      });
    }

    // Tanggal awal bulan berikutnya agar grid penuh 35 atau 42 sel
    const targetCells = cells.length <= 35 ? 35 : 42;
    const trailing = targetCells - cells.length;
    for (let d = 1; d <= trailing; d++) {
      const nextMIdx = viewMonthIdx === 11 ? 0 : viewMonthIdx + 1;
      const nextY = viewMonthIdx === 11 ? viewYear + 1 : viewYear;
      const yStr = String(nextY);
      const mStr = String(nextMIdx + 1).padStart(2, "0");
      const dStr = String(d).padStart(2, "0");
      const dow = new Date(Date.UTC(nextY, nextMIdx, d)).getUTCDay();
      cells.push({
        dateStr: `${yStr}-${mStr}-${dStr}`,
        yStr,
        mStr,
        dStr,
        dayNum: d,
        inCurrentMonth: false,
        isSunday: dow === 0,
      });
    }

    return cells;
  }, [viewYear, viewMonthIdx]);

  function stepCalendarMonth(delta: number) {
    const d = new Date(Date.UTC(viewYear, viewMonthIdx + delta, 1));
    setViewYear(d.getUTCFullYear());
    setViewMonthIdx(d.getUTCMonth());
  }

  const buttonLabel =
    month === "all"
      ? "Pilih Tanggal"
      : day === "all"
        ? "Semua Tanggal"
        : `${Number(day)} ${MONTH_SHORT[Number(month) - 1] || month} ${year}`;

  const widthClass = fullWidth ? "w-full rounded-2xl px-3.5" : "w-full lg:w-44 rounded-xl px-3";
  const popoverAlignClass =
    align === "left"
      ? "left-0 right-auto"
      : "right-0 sm:left-0 lg:right-0 lg:left-auto";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className={`${widthClass} border py-2 text-xs font-semibold flex items-center justify-between gap-2 transition focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 ${
          open
            ? "border-[#008fa6] bg-white text-[#006b7f]"
            : fullWidth
              ? "border-[#bfeaf2] bg-white/85 hover:bg-[#f4fafc] text-[#0f2a33]"
              : "border-[#bfeaf2] bg-[#f4fafc] hover:bg-[#eef8fb] text-[#0f2a33] font-bold"
        }`}
      >
        <span className="inline-flex items-center gap-1.5 truncate">
          <CalendarDays className="w-3.5 h-3.5 text-[#007c92] shrink-0" />
          <span className="truncate">{buttonLabel}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#567079] shrink-0 transition-transform duration-200 ${
            open ? "rotate-180 text-[#007c92]" : ""
          }`}
        />
      </button>

      {open && (
        <div
          className={`absolute ${popoverAlignClass} top-full mt-2 z-50 w-[304px] rounded-[1.75rem] bg-white border border-[#d4ecf2] shadow-[0_22px_50px_rgba(11,40,48,0.16)] p-4 space-y-3`}
        >
          {/* Header Bulan & Navigasi */}
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => stepCalendarMonth(-1)}
              aria-label="Bulan sebelumnya"
              className="w-7 h-7 rounded-full bg-[#f4fafc] hover:bg-[#e6f7fa] border border-[#dceff4] text-[#006b7f] flex items-center justify-center transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-extrabold text-[#0f2a33]">
              {MONTH_NAMES[viewMonthIdx]} {viewYear}
            </span>
            <button
              type="button"
              onClick={() => stepCalendarMonth(1)}
              aria-label="Bulan berikutnya"
              className="w-7 h-7 rounded-full bg-[#f4fafc] hover:bg-[#e6f7fa] border border-[#dceff4] text-[#006b7f] flex items-center justify-center transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Pill Header Hari (Sen - Min) */}
          <div className="rounded-full bg-[#f1f5f9] px-1.5 py-1.5 grid grid-cols-7 text-center">
            {WEEKDAY_LABELS.map((wd, idx) => (
              <span
                key={wd}
                className={`text-[11px] font-bold ${
                  idx === 6 ? "text-[#0f2a33]" : "text-slate-500"
                }`}
              >
                {wd}
              </span>
            ))}
          </div>

          {/* Grid Angka Tanggal */}
          <div className="grid grid-cols-7 gap-y-1 text-center">
            {calendarCells.map((cell) => {
              const isSelected = selectedDateStr === cell.dateStr;
              const isToday = todayStr === cell.dateStr;

              return (
                <div
                  key={cell.dateStr}
                  className="flex items-center justify-center py-0.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDate(cell.yStr, cell.mStr, cell.dStr);
                      setOpen(false);
                    }}
                    className={`w-9 h-9 rounded-full text-xs flex items-center justify-center transition tabular-nums ${
                      isSelected
                        ? "bg-[#007c92] text-white font-extrabold shadow-sm shadow-[#007c92]/30"
                        : !cell.inCurrentMonth
                          ? "text-slate-300 font-medium hover:bg-slate-50 hover:text-slate-500"
                          : isToday
                            ? "bg-[#e6f7fa] text-[#007c92] font-extrabold ring-1 ring-[#7dd3e1] hover:bg-[#d5f2f7]"
                            : cell.isSunday
                              ? "text-rose-600 font-semibold hover:bg-rose-50"
                              : "text-[#0f2a33] font-semibold hover:bg-[#eef8fb]"
                    }`}
                  >
                    {cell.dayNum}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Footer Aksi Cepat */}
          <div className="pt-2 border-t border-[#eef6f8] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onSelectAllDaysInMonth();
                setOpen(false);
              }}
              className="px-3 py-1.5 rounded-full bg-[#f4fafc] hover:bg-[#e6f7fa] border border-[#dceff4] text-[11px] font-bold text-[#567079] hover:text-[#006b7f] transition"
            >
              Semua Tanggal
            </button>
            <button
              type="button"
              onClick={() => {
                const [ty, tm, td] = todayStr.split("-");
                onSelectDate(ty, tm, td);
                setOpen(false);
              }}
              className="px-3 py-1.5 rounded-full bg-[#e6f7fa] hover:bg-[#d5f2f7] border border-[#bfeaf2] text-[11px] font-extrabold text-[#006b7f] transition"
            >
              Hari Ini
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
