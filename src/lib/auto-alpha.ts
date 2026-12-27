import { prisma } from "@/lib/prisma";
import { getResolvedHolidayMapForDates } from "@/lib/holiday-sync";
import { getWibDateString, parseDateOnly } from "@/lib/time";
import { parseWfhDays } from "@/lib/wfh";
import { resolveEffectiveShiftTimes } from "@/lib/work-schedule";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const AUTO_SYNC_COOLDOWN_MS = 5 * 60 * 1000;

const globalForAlpha = globalThis as unknown as {
  __autoAlphaLastSyncAt?: number;
  __autoAlphaInFlight?: Promise<number> | null;
};

export interface AlphaCandidate {
  userId: number;
  nik: string;
  name: string;
  positionName: string;
  shiftName: string;
  siteId: number;
  shiftId: number | null;
  dateStr: string;
}

export interface BatchAlphaResult {
  dryRun: boolean;
  startDate: string;
  endDate: string;
  createdCount: number;
  skippedHolidayCount: number;
  candidates: AlphaCandidate[];
}

function enumerateDateStrings(
  startDateStr: string,
  endDateStr: string,
  maxDays = 62
): string[] {
  const start = parseDateOnly(startDateStr);
  const end = parseDateOnly(endDateStr);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return [];
  }
  if (start > end) return [];

  const dates: string[] = [];
  const cur = new Date(start);
  while (cur <= end && dates.length < maxDays) {
    dates.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return dates;
}

export function isShiftFinishedForDate(
  dateStr: string,
  shift: { endTime: string; isOvernight: boolean } | null,
  now: Date = new Date()
): boolean {
  const todayStr = getWibDateString(now);
  if (dateStr > todayStr) return false;

  const endTimeStr = shift?.endTime || "17:00";
  const [eh, em] = endTimeStr.split(":").map(Number);
  const endHour = Number.isFinite(eh) ? eh : 17;
  const endMin = Number.isFinite(em) ? em : 0;

  // Titik akhir shift dalam epoch UTC (berdasarkan tanggal mulai shift di WIB)
  const wibMidnightUtcMs = parseDateOnly(dateStr).getTime() - WIB_OFFSET_MS;
  const extraDayMs = shift?.isOvernight ? 24 * 60 * 60 * 1000 : 0;
  const shiftEndUtcMs =
    wibMidnightUtcMs + extraDayMs + (endHour * 60 + endMin) * 60 * 1000;

  return now.getTime() > shiftEndUtcMs;
}

export async function processAlphaForRange(params: {
  startDateStr: string;
  endDateStr: string;
  positionId?: number | null;
  onlyFinishedShifts: boolean;
  dryRun: boolean;
  isManual: boolean;
}): Promise<BatchAlphaResult> {
  const now = new Date();
  const todayStr = getWibDateString(now);
  const clampedEnd =
    params.endDateStr > todayStr ? todayStr : params.endDateStr;

  const dateStrings = enumerateDateStrings(params.startDateStr, clampedEnd);
  if (dateStrings.length === 0) {
    return {
      dryRun: params.dryRun,
      startDate: params.startDateStr,
      endDate: clampedEnd,
      createdCount: 0,
      skippedHolidayCount: 0,
      candidates: [],
    };
  }

  const rangeStartDate = parseDateOnly(dateStrings[0]);
  const prevDayStartDate = new Date(rangeStartDate.getTime() - 86400000);
  const rangeEndDate = parseDateOnly(dateStrings[dateStrings.length - 1]);

  const userWhere: {
    role: "OUTSOURCING";
    isActive: true;
    siteId: { not: null };
    positionId?: number;
  } = {
    role: "OUTSOURCING",
    isActive: true,
    siteId: { not: null },
  };
  if (params.positionId && Number.isInteger(params.positionId)) {
    userWhere.positionId = params.positionId;
  }

  const [holidayMap, employees, existingAttendances, approvedLeaves] =
    await Promise.all([
      getResolvedHolidayMapForDates([
        dateStrings[0],
        dateStrings[dateStrings.length - 1],
      ]),
      prisma.user.findMany({
      where: userWhere,
      select: {
        id: true,
        nik: true,
        name: true,
        siteId: true,
        shiftId: true,
        createdAt: true,
        position: {
          select: {
            id: true,
            name: true,
            offDays: true,
            workSchedules: {
              select: {
                dayOfWeek: true,
                mode: true,
                earlyOutMinutes: true,
                customStartTime: true,
                customEndTime: true,
              },
            },
          },
        },
        shift: {
          select: {
            id: true,
            name: true,
            startTime: true,
            endTime: true,
            isOvernight: true,
          },
        },
      },
      orderBy: [{ position: { name: "asc" } }, { name: "asc" }],
    }),
    prisma.attendance.findMany({
      where: {
        date: {
          gte: prevDayStartDate,
          lte: rangeEndDate,
        },
      },
      select: {
        userId: true,
        date: true,
        status: true,
        checkInTime: true,
        checkOutTime: true,
        user: {
          select: {
            position: { select: { name: true } },
          },
        },
        shift: {
          select: {
            name: true,
            isOvernight: true,
          },
        },
      },
    }),
    prisma.leaveRequest.findMany({
      where: {
        status: "APPROVED",
        startDate: { lte: rangeEndDate },
        endDate: { gte: rangeStartDate },
      },
      select: {
        userId: true,
        startDate: true,
        endDate: true,
      },
    }),
  ]);

  const attendanceMap = new Map<string, (typeof existingAttendances)[number]>();
  const securityQuotaByDate = new Map<
    string,
    { pagi: number; malam: number; totalWorking: number }
  >();

  for (const a of existingAttendances) {
    const dStr = a.date.toISOString().slice(0, 10);
    attendanceMap.set(`${a.userId}|${dStr}`, a);

    const isSecAtt = (a.user?.position?.name ?? "")
      .toLowerCase()
      .includes("security");
    const isWorkingStatus =
      a.status === "HADIR" ||
      a.status === "TERLAMBAT" ||
      a.status === "IZIN" ||
      a.status === "SAKIT" ||
      a.status === "CUTI";
    if (isSecAtt && isWorkingStatus) {
      const entry = securityQuotaByDate.get(dStr) ?? {
        pagi: 0,
        malam: 0,
        totalWorking: 0,
      };
      const slot =
        a.shift?.isOvernight || (a.shift?.name ?? "").toLowerCase().includes("malam")
          ? "MALAM"
          : "PAGI";
      if (slot === "PAGI") entry.pagi++;
      else entry.malam++;
      entry.totalWorking++;
      securityQuotaByDate.set(dStr, entry);
    }
  }

  const hasApprovedLeave = (userId: number, dateStr: string) => {
    const dTime = parseDateOnly(dateStr).getTime();
    return approvedLeaves.some(
      (l) =>
        l.userId === userId &&
        l.startDate.getTime() <= dTime &&
        l.endDate.getTime() >= dTime
    );
  };

  let skippedHolidayCount = 0;
  const candidates: AlphaCandidate[] = [];

  for (const dateStr of dateStrings) {
    const dObj = parseDateOnly(dateStr);
    const dow = dObj.getUTCDay();
    const isNationalHoliday = Boolean(holidayMap[dateStr]);

    const prevDateStr = new Date(dObj.getTime() - 86400000)
      .toISOString()
      .slice(0, 10);
    const secQuota = securityQuotaByDate.get(dateStr) ?? {
      pagi: 0,
      malam: 0,
      totalWorking: 0,
    };

    for (const emp of employees) {
      if (!emp.siteId) continue;

      // Jangan menandai ALPHA sebelum tanggal akun dibuat (WIB)
      const empCreatedWib = getWibDateString(emp.createdAt);
      if (dateStr < empCreatedWib) continue;

      const key = `${emp.id}|${dateStr}`;
      if (attendanceMap.has(key)) continue;
      if (hasApprovedLeave(emp.id, dateStr)) continue;

      const isSecurity = (emp.position?.name ?? "")
        .toLowerCase()
        .includes("security");

      // Kecualikan hari libur nasional (untuk non-Security) dan offDays jabatan
      const positionOffDays = parseWfhDays(emp.position?.offDays);
      const isHolidayForEmp = isSecurity
        ? positionOffDays.includes(dow)
        : isNationalHoliday || positionOffDays.includes(dow);

      if (isHolidayForEmp) {
        skippedHolidayCount++;
        continue;
      }

      if (isSecurity) {
        // 1) Proteksi Lepas Piket Lintas Malam (mis. masuk 22 malam -> pulang 23 pagi):
        //    Jika baru saja absen pulang Shift Malam dari kemarin dan hari ini tidak masuk shift baru, jangan ditandai ALPHA.
        const yesterdayAtt = attendanceMap.get(`${emp.id}|${prevDateStr}`);
        const justFinishedOvernightYesterday = Boolean(
          yesterdayAtt?.shift?.isOvernight && yesterdayAtt.checkOutTime
        );
        if (justFinishedOvernightYesterday) {
          skippedHolidayCount++;
          continue;
        }

        // 2) Pengaman Kuota Penjagaan (2 Pagi + 2 Malam = 4 orang):
        //    Jika kuota 4 personel Security pada tanggal ini sudah terpenuhi oleh rekan lain, sisa personel dianggap Libur (bukan ALPHA).
        if (secQuota.totalWorking >= 4) {
          skippedHolidayCount++;
          continue;
        }
      }

      const baseShift = isSecurity
        ? {
            name: "Security Shift Malam",
            startTime: "20:00",
            endTime: "08:00",
            isOvernight: true,
          }
        : emp.shift;
      const effectiveShift = resolveEffectiveShiftTimes(
        baseShift,
        emp.position?.workSchedules,
        dateStr
      );

      if (
        params.onlyFinishedShifts &&
        !isShiftFinishedForDate(dateStr, effectiveShift, now)
      ) {
        continue;
      }

      candidates.push({
        userId: emp.id,
        nik: emp.nik,
        name: emp.name,
        positionName: emp.position?.name ?? "-",
        shiftName: emp.shift?.name ?? "-",
        siteId: emp.siteId,
        shiftId: emp.shiftId,
        dateStr,
      });
    }
  }

  let createdCount = 0;
  if (!params.dryRun && candidates.length > 0) {
    const noteText = params.isManual
      ? "[Manual Massal] Tidak hadir tanpa keterangan (Rekap Admin)"
      : "[Otomatis] Tidak ada absensi hingga melewati jam kerja";

    const res = await prisma.attendance.createMany({
      data: candidates.map((c) => ({
        userId: c.userId,
        siteId: c.siteId,
        shiftId: c.shiftId,
        date: parseDateOnly(c.dateStr),
        status: "ALPHA",
        notes: noteText,
        isManualCorrection: params.isManual,
      })),
      skipDuplicates: true,
    });
    createdCount = res.count;
  }

  return {
    dryRun: params.dryRun,
    startDate: dateStrings[0],
    endDate: dateStrings[dateStrings.length - 1],
    createdCount,
    skippedHolidayCount,
    candidates,
  };
}

/**
 * Menjalankan sinkronisasi ALPHA otomatis (throttled per 5 menit) untuk
 * rentang 14 hari terakhir pada shift yang jam pulangnya sudah terlewati.
 */
export async function ensureAutoAlphaSynced(force = false): Promise<number> {
  const nowMs = Date.now();
  if (
    !force &&
    globalForAlpha.__autoAlphaLastSyncAt &&
    nowMs - globalForAlpha.__autoAlphaLastSyncAt < AUTO_SYNC_COOLDOWN_MS
  ) {
    return 0;
  }

  if (globalForAlpha.__autoAlphaInFlight) {
    return globalForAlpha.__autoAlphaInFlight;
  }

  globalForAlpha.__autoAlphaLastSyncAt = nowMs;

  const task = (async () => {
    try {
      const now = new Date(nowMs);
      const lookbackStart = new Date(nowMs - 13 * 24 * 60 * 60 * 1000);
      const result = await processAlphaForRange({
        startDateStr: getWibDateString(lookbackStart),
        endDateStr: getWibDateString(now),
        onlyFinishedShifts: true,
        dryRun: false,
        isManual: false,
      });
      return result.createdCount;
    } catch (err) {
      console.error("Auto-alpha sync error:", err);
      return 0;
    } finally {
      globalForAlpha.__autoAlphaInFlight = null;
    }
  })();

  globalForAlpha.__autoAlphaInFlight = task;
  return task;
}
