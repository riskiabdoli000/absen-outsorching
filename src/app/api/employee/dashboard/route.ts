import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  calculateWorkMinutes,
  formatTimeWib,
  getTodayDateOnly,
  getYesterdayDateOnly,
  getWibDateString,
  parseDateOnly,
} from "@/lib/time";
import { formatWfhDaysLabel, isWfhScheduledToday } from "@/lib/wfh";
import { getPositionHolidayToday } from "@/lib/holidays";
import { getResolvedHolidayMapForDates } from "@/lib/holiday-sync";
import { resolveEffectiveShiftTimes } from "@/lib/work-schedule";

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "OUTSOURCING") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      nik: true,
      name: true,
      gender: true,
      avatarUrl: true,
      email: true,
      phone: true,
      companyName: true,
      position: {
        select: {
          id: true,
          name: true,
          allowOutsideRadius: true,
          wfhDays: true,
          offDays: true,
          workSchedules: {
            orderBy: { dayOfWeek: "asc" },
            select: {
              id: true,
              dayOfWeek: true,
              mode: true,
              earlyOutMinutes: true,
              customStartTime: true,
              customEndTime: true,
              notes: true,
            },
          },
        },
      },
      site: {
        select: {
          id: true,
          name: true,
          clientName: true,
          address: true,
          latitude: true,
          longitude: true,
          radiusMeters: true,
        },
      },
      shift: {
        select: {
          id: true,
          name: true,
          startTime: true,
          endTime: true,
          isOvernight: true,
          lateToleranceMinutes: true,
        },
      },
    },
  });

  if (!user) {
    return NextResponse.json({ error: "User tidak ditemukan." }, { status: 404 });
  }

  const now = new Date();
  const wibStr = getWibDateString(now);
  const todayDate = getTodayDateOnly(now);
  const yesterdayDate = getYesterdayDateOnly(now);
  const yesterdayStr = yesterdayDate.toISOString().slice(0, 10);

  // Cek absensi hari ini terlebih dahulu
  let activeAttendance = await prisma.attendance.findUnique({
    where: {
      userId_date: {
        userId: user.id,
        date: todayDate,
      },
    },
    include: {
      site: true,
      shift: true,
      logbook: {
        include: {
          photos: { orderBy: { sortOrder: "asc" } },
        },
      },
    },
  });

  const yesterdayAttendance = await prisma.attendance.findUnique({
    where: {
      userId_date: {
        userId: user.id,
        date: yesterdayDate,
      },
    },
    include: {
      site: true,
      shift: true,
      logbook: {
        include: {
          photos: { orderBy: { sortOrder: "asc" } },
        },
      },
    },
  });

  // Jika belum ada absen hari ini, cek apakah ada shift malam (overnight) dari kemarin yang belum di-check-out
  if (
    !activeAttendance &&
    yesterdayAttendance &&
    yesterdayAttendance.shift?.isOvernight &&
    yesterdayAttendance.checkInTime &&
    !yesterdayAttendance.checkOutTime &&
    (yesterdayAttendance.status === "HADIR" ||
      yesterdayAttendance.status === "TERLAMBAT")
  ) {
    activeAttendance = yesterdayAttendance;
  }

  // Info jika pagi ini baru saja absen pulang dari shift malam kemarin
  const yesterdayCompletedOvernight =
    yesterdayAttendance &&
    yesterdayAttendance.shift?.isOvernight &&
    yesterdayAttendance.checkInTime &&
    yesterdayAttendance.checkOutTime
      ? {
          dateStr: yesterdayStr,
          shiftName: yesterdayAttendance.shift.name,
          checkInTimeLabel: formatTimeWib(yesterdayAttendance.checkInTime),
          checkOutTimeLabel: formatTimeWib(yesterdayAttendance.checkOutTime),
        }
      : null;

  // Untuk petugas Security yang rolling shift, sediakan pilihan Shift Pagi & Malam
  const isSecurity = (user.position?.name ?? "").toLowerCase().includes("security");
  const rawAvailableShifts = isSecurity
    ? await prisma.shift.findMany({
        where: { name: { contains: "Security" } },
        select: {
          id: true,
          name: true,
          startTime: true,
          endTime: true,
          isOvernight: true,
          lateToleranceMinutes: true,
        },
        orderBy: { startTime: "asc" },
      })
    : [];

  const availableShifts = rawAvailableShifts.map((sh) => {
    const resolved = resolveEffectiveShiftTimes(
      sh,
      user.position?.workSchedules,
      now
    );
    return resolved
      ? {
          ...sh,
          startTime: resolved.startTime,
          endTime: resolved.endTime,
          isOvernight: resolved.isOvernight,
          isCustomSchedule: resolved.isCustomSchedule,
          ruleSummary: resolved.ruleSummary,
        }
      : sh;
  });

  // Ringkasan bulan berjalan (WIB)
  const [yearStr, monthStr] = wibStr.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const monthStart = parseDateOnly(`${yearStr}-${monthStr}-01`);
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const monthEnd = parseDateOnly(
    `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`
  );

  const monthAttendances = await prisma.attendance.findMany({
    where: {
      userId: user.id,
      date: {
        gte: monthStart,
        lt: monthEnd,
      },
    },
  });

  let hadirCount = 0;
  let terlambatCount = 0;
  let izinCount = 0;
  let totalWorkMinutes = 0;

  for (const att of monthAttendances) {
    if (att.status === "HADIR") hadirCount++;
    else if (att.status === "TERLAMBAT") terlambatCount++;
    else if (
      att.status === "IZIN" ||
      att.status === "SAKIT" ||
      att.status === "CUTI"
    ) {
      izinCount++;
    }
    totalWorkMinutes += calculateWorkMinutes(att.checkInTime, att.checkOutTime);
  }

  const pendingLeavesCount = await prisma.leaveRequest.count({
    where: { userId: user.id, status: "PENDING" },
  });

  // Data grafik 7 hari terakhir (WIB)
  const sevenDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
  const weekStartDate = parseDateOnly(getWibDateString(sevenDaysAgo));
  const weekAttendances = await prisma.attendance.findMany({
    where: {
      userId: user.id,
      date: {
        gte: weekStartDate,
        lte: todayDate,
      },
    },
  });

  const weekMap = new Map(
    weekAttendances.map((a) => [a.date.toISOString().slice(0, 10), a])
  );
  const DAY_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const weeklyChart: Array<{
    dateStr: string;
    dayLabel: string;
    workHours: number;
    status: string;
  }> = [];

  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
    const dStr = getWibDateString(d);
    const parsed = parseDateOnly(dStr);
    const dow = parsed.getUTCDay();
    const att = weekMap.get(dStr);

    let mins = 0;
    if (att) {
      if (att.checkInTime && att.checkOutTime) {
        mins = calculateWorkMinutes(att.checkInTime, att.checkOutTime);
      } else if (att.checkInTime && dStr === wibStr) {
        mins = calculateWorkMinutes(att.checkInTime, now);
      }
    }

    weeklyChart.push({
      dateStr: dStr,
      dayLabel: DAY_SHORT[dow],
      workHours: Number((mins / 60).toFixed(1)),
      status: att?.status ?? "NONE",
    });
  }

  const holidayMap = await getResolvedHolidayMapForDates([now]);
  const holidayInfo = getPositionHolidayToday(
    user.position?.offDays,
    now,
    user.position?.name,
    holidayMap
  );
  const isWfhAllowedToday =
    !holidayInfo.isHoliday && isWfhScheduledToday(user.position?.wfhDays, now);
  const wfhScheduleLabel = formatWfhDaysLabel(user.position?.wfhDays);

  const effectiveShift = resolveEffectiveShiftTimes(
    activeAttendance?.shift ?? (isSecurity ? null : user.shift),
    user.position?.workSchedules,
    activeAttendance?.date ?? now
  );
  const defaultEffectiveShift = resolveEffectiveShiftTimes(
    user.shift,
    user.position?.workSchedules,
    now
  );

  return NextResponse.json({
    user,
    availableShifts,
    effectiveShift,
    defaultEffectiveShift,
    yesterdayCompletedOvernight,
    isWfhAllowedToday,
    wfhScheduleLabel,
    isHolidayToday: holidayInfo.isHoliday,
    holidayReason: holidayInfo.reason,
    offDaysLabel: holidayInfo.scheduleLabel,
    todayDayName: holidayInfo.todayDayName,
    todayDate: wibStr,
    activeAttendance,
    monthlySummary: {
      hadir: hadirCount,
      terlambat: terlambatCount,
      izin: izinCount,
      totalWorkMinutes,
    },
    pendingLeavesCount,
    weeklyChart,
  });
}
