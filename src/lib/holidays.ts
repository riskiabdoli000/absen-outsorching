import { getWibDateString, toWibShiftedDate } from "@/lib/time";
import { formatWfhDaysLabel, getWibDayName, parseWfhDays } from "@/lib/wfh";

// Daftar Hari Libur Nasional Indonesia (2025 - 2027)
export const INDONESIA_HOLIDAYS: Record<string, string> = {
  "2025-01-01": "Tahun Baru 2025 Masehi",
  "2025-01-27": "Isra Mikraj Nabi Muhammad SAW",
  "2025-01-29": "Tahun Baru Imlek 2576",
  "2025-03-29": "Hari Suci Nyepi",
  "2025-03-31": "Idul Fitri 1446 H",
  "2025-04-01": "Idul Fitri 1446 H",
  "2025-04-18": "Wafat Yesus Kristus",
  "2025-05-01": "Hari Buruh Internasional",
  "2025-05-12": "Hari Raya Waisak 2569 BE",
  "2025-05-29": "Kenaikan Yesus Kristus",
  "2025-06-01": "Hari Lahir Pancasila",
  "2025-06-06": "Idul Adha 1446 H",
  "2025-06-27": "Tahun Baru Islam 1447 H",
  "2025-08-17": "Hari Kemerdekaan RI",
  "2025-09-05": "Maulid Nabi Muhammad SAW",
  "2025-12-25": "Hari Raya Natal",

  "2026-01-01": "Tahun Baru 2026 Masehi",
  "2026-01-16": "Isra Mikraj Nabi Muhammad SAW",
  "2026-02-17": "Tahun Baru Imlek 2577",
  "2026-03-19": "Hari Suci Nyepi",
  "2026-03-21": "Idul Fitri 1447 H",
  "2026-03-22": "Idul Fitri 1447 H",
  "2026-04-03": "Wafat Yesus Kristus",
  "2026-05-01": "Hari Buruh Internasional",
  "2026-05-14": "Kenaikan Yesus Kristus",
  "2026-05-27": "Idul Adha 1447 H",
  "2026-05-31": "Hari Raya Waisak 2570 BE",
  "2026-06-01": "Hari Lahir Pancasila",
  "2026-06-16": "Tahun Baru Islam 1448 H",
  "2026-08-17": "Hari Kemerdekaan RI",
  "2026-08-25": "Maulid Nabi Muhammad SAW",
  "2026-12-24": "Cuti Bersama Hari Raya Natal",
  "2026-12-25": "Hari Raya Natal",

  "2027-01-01": "Tahun Baru 2027 Masehi",
  "2027-01-05": "Isra Mikraj Nabi Muhammad SAW",
  "2027-02-06": "Tahun Baru Imlek 2578",
  "2027-03-09": "Hari Suci Nyepi",
  "2027-03-10": "Idul Fitri 1448 H",
  "2027-03-11": "Idul Fitri 1448 H",
  "2027-03-26": "Wafat Yesus Kristus",
  "2027-05-01": "Hari Buruh Internasional",
  "2027-05-06": "Kenaikan Yesus Kristus",
  "2027-05-17": "Idul Adha 1448 H",
  "2027-05-20": "Hari Raya Waisak 2571 BE",
  "2027-06-01": "Hari Lahir Pancasila",
  "2027-06-06": "Tahun Baru Islam 1449 H",
  "2027-08-17": "Hari Kemerdekaan RI",
  "2027-08-15": "Maulid Nabi Muhammad SAW",
  "2027-12-25": "Hari Raya Natal",

  // Hari libur tetap 2028 (hari besar keagamaan/SKB tambahan dapat diisi lewat EXTRA_HOLIDAYS_JSON)
  "2028-01-01": "Tahun Baru 2028 Masehi",
  "2028-05-01": "Hari Buruh Internasional",
  "2028-06-01": "Hari Lahir Pancasila",
  "2028-08-17": "Hari Kemerdekaan RI",
  "2028-12-25": "Hari Raya Natal",
  ...loadExtraHolidaysFromEnv(),
};

function loadExtraHolidaysFromEnv(): Record<string, string> {
  const raw = process.env.EXTRA_HOLIDAYS_JSON?.trim();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const extra: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === "string" && v.trim()) {
        extra[k] = v.trim();
      }
    }
    return extra;
  } catch {
    return {};
  }
}

/**
 * Mengembalikan keterangan hari libur jika tanggal merupakan libur nasional,
 * jadwal libur jabatan (`offDays`), atau akhir pekan (non-Security).
 * Untuk Security, tidak ada libur rutin kecuali diatur pada `offDays` atau memilih Libur saat absen.
 */
export function getHolidayLabel(
  dateStr: string,
  dayOfWeek: number, // 0 = Minggu, 6 = Sabtu
  shiftName?: string | null,
  offDays?: string | null,
  positionName?: string | null,
  holidayMap?: Record<string, string>
): string | null {
  const isSecurity = (positionName || shiftName || "")
    .toLowerCase()
    .includes("security");

  const activeHolidays = holidayMap ?? INDONESIA_HOLIDAYS;
  if (!isSecurity && activeHolidays[dateStr]) {
    return activeHolidays[dateStr];
  }

  const customOff = parseWfhDays(offDays);
  if (customOff.length > 0) {
    if (!customOff.includes(dayOfWeek)) return null;
    if (dayOfWeek === 0) return "Hari Minggu (Libur)";
    if (dayOfWeek === 6) return "Hari Sabtu (Libur)";
    return "Jadwal Libur Jabatan";
  }

  if (isSecurity) return null;

  if (dayOfWeek === 0) return "Hari Minggu (Libur)";
  if (dayOfWeek === 6) return "Akhir Pekan (Libur)";
  return null;
}

/**
 * Mengecek apakah hari ini (WIB) merupakan hari libur nasional atau hari libur rutin jabatan.
 * Petugas Security rolling tetap masuk pada tanggal merah kecuali diatur pada offDays.
 */
export function getPositionHolidayToday(
  offDays: string | null | undefined,
  now: Date = new Date(),
  positionName?: string | null,
  holidayMap?: Record<string, string>
): {
  isHoliday: boolean;
  reason: string | null;
  scheduleLabel: string;
  todayDayName: string;
} {
  const days = parseWfhDays(offDays);
  const wib = toWibShiftedDate(now);
  const dow = wib.getUTCDay();
  const todayStr = getWibDateString(now);
  const todayDayName = getWibDayName(now);
  const scheduleLabel = formatWfhDaysLabel(offDays);
  const isSecurity = (positionName ?? "").toLowerCase().includes("security");
  const activeHolidays = holidayMap ?? INDONESIA_HOLIDAYS;

  if (!isSecurity && activeHolidays[todayStr]) {
    return {
      isHoliday: true,
      reason: `Hari Libur Nasional (${activeHolidays[todayStr]})`,
      scheduleLabel,
      todayDayName,
    };
  }

  if (!days.includes(dow)) {
    return {
      isHoliday: false,
      reason: null,
      scheduleLabel,
      todayDayName,
    };
  }

  const reason =
    dow === 0 || dow === 6
      ? `Hari ${todayDayName} (Akhir Pekan — Libur Rutin)`
      : `Hari ${todayDayName} (Jadwal Libur Jabatan)`;

  return {
    isHoliday: true,
    reason,
    scheduleLabel,
    todayDayName,
  };
}
