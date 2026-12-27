import { prisma } from "@/lib/prisma";
import { INDONESIA_HOLIDAYS } from "@/lib/holidays";
import { getWibDateString, parseDateOnly } from "@/lib/time";

const SYNC_TTL_MS = 24 * 60 * 60 * 1000;
const ERROR_COOLDOWN_MS = 15 * 60 * 1000;

interface ExternalHolidayItem {
  dateStr: string;
  name: string;
}

const globalForHolidays = globalThis as unknown as {
  __holidaySyncAt?: Record<number, number>;
  __holidaySyncInFlight?: Record<number, Promise<number> | undefined>;
};

async function fetchExternalHolidaysForYear(
  year: number
): Promise<ExternalHolidayItem[] | null> {
  // Sumber utama: api-hari-libur.vercel.app (SKB 3 Menteri: Libur Nasional + Cuti Bersama)
  try {
    const res = await fetch(
      `https://api-hari-libur.vercel.app/api?year=${year}`,
      {
        signal: AbortSignal.timeout(6000),
        cache: "no-store",
      }
    );
    if (res.ok) {
      const json = (await res.json()) as {
        data?: Array<{ date?: string; description?: string }>;
      };
      if (Array.isArray(json.data) && json.data.length > 0) {
        const items: ExternalHolidayItem[] = [];
        for (const item of json.data) {
          const dateStr = String(item.date ?? "").trim();
          const name = String(item.description ?? "").trim();
          if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr) && name) {
            items.push({ dateStr, name: name.slice(0, 180) });
          }
        }
        if (items.length > 0) return items;
      }
    }
  } catch {
    // Lanjut ke sumber cadangan
  }

  // Sumber cadangan: dayoffapi.vercel.app
  try {
    const res = await fetch(
      `https://dayoffapi.vercel.app/api?year=${year}`,
      {
        signal: AbortSignal.timeout(6000),
        cache: "no-store",
      }
    );
    if (res.ok) {
      const json = (await res.json()) as Array<{
        tanggal?: string;
        keterangan?: string;
      }>;
      if (Array.isArray(json) && json.length > 0) {
        const items: ExternalHolidayItem[] = [];
        for (const item of json) {
          const dateStr = String(item.tanggal ?? "").trim();
          const name = String(item.keterangan ?? "").trim();
          if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr) && name) {
            items.push({ dateStr, name: name.slice(0, 180) });
          }
        }
        if (items.length > 0) return items;
      }
    }
  } catch {
    // Offline atau kedua sumber timeout
  }

  return null;
}

export async function syncYearHolidays(
  year: number,
  force = false
): Promise<number> {
  if (!Number.isInteger(year) || year < 2020 || year > 2100) return 0;

  if (!globalForHolidays.__holidaySyncAt) {
    globalForHolidays.__holidaySyncAt = {};
  }
  if (!globalForHolidays.__holidaySyncInFlight) {
    globalForHolidays.__holidaySyncInFlight = {};
  }

  const nowMs = Date.now();
  const lastSync = globalForHolidays.__holidaySyncAt[year] ?? 0;

  if (!force && nowMs - lastSync < SYNC_TTL_MS) {
    return 0;
  }

  const existingTask = globalForHolidays.__holidaySyncInFlight[year];
  if (existingTask) return existingTask;

  const task = (async () => {
    try {
      // Jika tidak dipaksa dan DB sudah memiliki data API untuk tahun ini & masih baru, skip
      if (!force && lastSync === 0) {
        const count = await prisma.publicHoliday.count({
          where: { year, source: "API" },
        });
        if (count > 0) {
          globalForHolidays.__holidaySyncAt![year] = Date.now();
          return 0;
        }
      }

      const items = await fetchExternalHolidaysForYear(year);
      if (!items) {
        // Mundurkan retry 15 menit bila offline agar request absensi tidak melambat
        globalForHolidays.__holidaySyncAt![year] =
          Date.now() - SYNC_TTL_MS + ERROR_COOLDOWN_MS;
        return 0;
      }

      const existingRows = await prisma.publicHoliday.findMany({
        where: { year },
        select: { id: true, date: true, source: true, name: true },
      });
      const existingByDate = new Map(
        existingRows.map((r) => [r.date.toISOString().slice(0, 10), r])
      );

      let upserted = 0;
      for (const item of items) {
        const existing = existingByDate.get(item.dateStr);
        if (existing) {
          // Hormati libur khusus CUSTOM Admin & jangan reset status isActive yang dinonaktifkan Admin
          if (existing.source === "API" && existing.name !== item.name) {
            await prisma.publicHoliday.update({
              where: { id: existing.id },
              data: { name: item.name },
            });
            upserted++;
          }
          continue;
        }

        await prisma.publicHoliday.create({
          data: {
            date: parseDateOnly(item.dateStr),
            name: item.name,
            source: "API",
            isActive: true,
            year,
          },
        });
        upserted++;
      }

      globalForHolidays.__holidaySyncAt![year] = Date.now();
      return upserted;
    } finally {
      globalForHolidays.__holidaySyncInFlight![year] = undefined;
    }
  })();

  globalForHolidays.__holidaySyncInFlight[year] = task;
  return task;
}

/**
 * Menghapus record ALPHA otomatis pada tanggal-tanggal libur aktif untuk jabatan non-Security.
 */
export async function cleanAutoAlphaOnHolidayDates(
  dateStrings?: string[]
): Promise<number> {
  const activeHolidays = await prisma.publicHoliday.findMany({
    where: {
      isActive: true,
      ...(dateStrings && dateStrings.length > 0
        ? { date: { in: dateStrings.map((d) => parseDateOnly(d)) } }
        : {}),
    },
    select: { date: true },
  });

  if (activeHolidays.length === 0) return 0;

  const res = await prisma.attendance.deleteMany({
    where: {
      date: { in: activeHolidays.map((h) => h.date) },
      status: "ALPHA",
      isManualCorrection: false,
      user: {
        NOT: {
          position: { name: { contains: "Security" } },
        },
      },
    },
  });

  return res.count;
}

export async function getResolvedHolidayMapForYears(
  years: number[]
): Promise<Record<string, string>> {
  const uniqueYears = Array.from(
    new Set(
      years.filter((y) => Number.isInteger(y) && y >= 2020 && y <= 2100)
    )
  );
  if (uniqueYears.length === 0) return { ...INDONESIA_HOLIDAYS };

  await Promise.all(uniqueYears.map((y) => syncYearHolidays(y, false)));

  const dbHolidays = await prisma.publicHoliday.findMany({
    where: { year: { in: uniqueYears } },
    select: { date: true, name: true, isActive: true },
  });

  const result: Record<string, string> = {};
  for (const [dateStr, name] of Object.entries(INDONESIA_HOLIDAYS)) {
    const y = Number(dateStr.slice(0, 4));
    if (uniqueYears.includes(y)) {
      result[dateStr] = name;
    }
  }

  for (const row of dbHolidays) {
    const dStr = row.date.toISOString().slice(0, 10);
    if (row.isActive) {
      result[dStr] = row.name;
    } else {
      delete result[dStr];
    }
  }

  return result;
}

export async function getResolvedHolidayMapForDates(
  dates: Array<Date | string>
): Promise<Record<string, string>> {
  const years = new Set<number>();
  for (const d of dates) {
    const dStr = typeof d === "string" ? d.slice(0, 10) : getWibDateString(d);
    const y = Number(dStr.slice(0, 4));
    if (Number.isInteger(y) && y >= 2020 && y <= 2100) {
      years.add(y);
    }
  }
  if (years.size === 0) {
    years.add(Number(getWibDateString(new Date()).slice(0, 4)));
  }
  return getResolvedHolidayMapForYears(Array.from(years));
}
