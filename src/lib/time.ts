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
