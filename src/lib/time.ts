const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Mengembalikan objek Date yang merepresentasikan waktu lokal WIB (UTC+7)
 * sehingga getter UTC (getUTCHours, getUTCDate, dll.) menghasilkan nilai WIB.
 */
export function toWibShiftedDate(date: Date = new Date()): Date {
  return new Date(date.getTime() + WIB_OFFSET_MS);
}

/**
 * Mengembalikan string tanggal YYYY-MM-DD dalam zona waktu WIB (Asia/Jakarta).
 */
export function getWibDateString(date: Date = new Date()): string {
  const wib = toWibShiftedDate(date);
  const year = wib.getUTCFullYear();
  const month = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const day = String(wib.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Mengembalikan Date pada 00:00:00.000Z untuk tanggal YYYY-MM-DD (cocok untuk kolom @db.Date MySQL).
 */
export function parseDateOnly(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
}

/**
 * Memvalidasi dan mengonversi tanggal YYYY-MM-DD secara ketat (menolak 2026-02-31, 2026-13-01, dll).
 */
export function parseValidDateOnly(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== dateStr
  ) {
    return null;
  }
  return parsed;
}

/**
 * Mengonversi nilai datetime ISO/string menjadi Date valid atau null jika invalid.
 */
export function parseValidDateTime(value: unknown): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Memvalidasi string jam format HH:mm (00:00 - 23:59).
 */
export function isValidTimeHHMM(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/**
 * Memvalidasi format bulan YYYY-MM dengan bulan 01-12.
 */
export function isValidMonthString(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function getTodayDateOnly(now: Date = new Date()): Date {
  return parseDateOnly(getWibDateString(now));
}

export function getYesterdayDateOnly(now: Date = new Date()): Date {
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return parseDateOnly(getWibDateString(yesterday));
}

/**
 * Menentukan apakah check-in terlambat berdasarkan jam mulai shift (HH:mm) dan toleransi (menit) di WIB.
 */
export function isCheckInLate(
  checkInTime: Date,
  shiftStartTime: string,
  toleranceMinutes: number
): boolean {
  const wib = toWibShiftedDate(checkInTime);
  const currentMinutes = wib.getUTCHours() * 60 + wib.getUTCMinutes();

  const [startHour, startMinute] = shiftStartTime.split(":").map(Number);
  const allowedLatestMinutes = startHour * 60 + startMinute + toleranceMinutes;

  return currentMinutes > allowedLatestMinutes;
}

export function formatTimeWib(date: Date | string | null | undefined): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatDateId(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function calculateWorkMinutes(
  checkIn: Date | string | null | undefined,
  checkOut: Date | string | null | undefined
): number {
  if (!checkIn || !checkOut) return 0;
  const start = typeof checkIn === "string" ? new Date(checkIn) : checkIn;
  const end = typeof checkOut === "string" ? new Date(checkOut) : checkOut;
  const diff = Math.floor((end.getTime() - start.getTime()) / 60000);
  return diff > 0 ? diff : 0;
}

export function formatDuration(minutes: number): string {
  if (minutes <= 0) return "-";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}j ${m}m`;
}
