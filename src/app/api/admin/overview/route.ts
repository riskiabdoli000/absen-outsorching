import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { ensureAutoAlphaSynced } from "@/lib/auto-alpha";
import { prisma } from "@/lib/prisma";
import { getTodayDateOnly, getWibDateString } from "@/lib/time";
import { getPositionHolidayToday } from "@/lib/holidays";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  await ensureAutoAlphaSynced();

  const now = new Date();
  const todayDate = getTodayDateOnly(now);

  const [employees, todayAttendances, pendingLeavesCount, positions] =
    await Promise.all([
      prisma.user.findMany({
        where: { role: "OUTSOURCING", isActive: true },
        include: {
          position: { select: { id: true, name: true, offDays: true } },
          site: { select: { id: true, name: true } },
          shift: { select: { id: true, name: true, startTime: true, endTime: true } },
        },
      }),
      prisma.attendance.findMany({
        where: { date: todayDate },
        include: {
          user: {
            select: {
              id: true,
              nik: true,
              name: true,
              role: true,
              gender: true,
              avatarUrl: true,
              position: { select: { name: true } },
            },
          },
          deviceOwner: {
            select: { id: true, nik: true, name: true },
          },
          site: { select: { name: true } },
          shift: { select: { name: true, startTime: true, endTime: true } },
        },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.leaveRequest.count({ where: { status: "PENDING" } }),
      prisma.position.findMany({ orderBy: { name: "asc" } }),
    ]);

  let hadirCount = 0;
  let terlambatCount = 0;
  let izinCount = 0;
  let alphaCount = 0;
  let deviceMismatchCount = 0;

  const attByUser = new Map(todayAttendances.map((a) => [a.userId, a]));

  const isHolidayForEmployee = (emp: (typeof employees)[number]) =>
    getPositionHolidayToday(emp.position?.offDays, now, emp.position?.name)
      .isHoliday;

  let liburCount = 0;
  for (const emp of employees) {
    if (!attByUser.has(emp.id) && isHolidayForEmployee(emp)) {
      liburCount++;
    }
  }

  for (const att of todayAttendances) {
    if (att.isDeviceMismatch) deviceMismatchCount++;
    if (att.status === "HADIR") hadirCount++;
    else if (att.status === "TERLAMBAT") terlambatCount++;
    else if (att.status === "ALPHA") alphaCount++;
    else if (att.status === "LIBUR") liburCount++;
    else if (
      att.status === "IZIN" ||
      att.status === "SAKIT" ||
      att.status === "CUTI"
    ) {
      izinCount++;
    }
  }

  const belumAbsenCount = Math.max(
    0,
    employees.length -
      (hadirCount + terlambatCount + izinCount + alphaCount + liburCount)
  );

  // Breakdown per jabatan
  const positionBreakdown = positions.map((pos) => {
    const posEmployees = employees.filter((e) => e.positionId === pos.id);
    let posHadir = 0;
    let posTerlambat = 0;
    let posIzin = 0;
    let posAlpha = 0;
    let posLibur = 0;

    for (const emp of posEmployees) {
      const att = attByUser.get(emp.id);
      if (!att) {
        if (isHolidayForEmployee(emp)) posLibur++;
        continue;
      }
      if (att.status === "HADIR") posHadir++;
      else if (att.status === "TERLAMBAT") posTerlambat++;
      else if (att.status === "ALPHA") posAlpha++;
      else if (att.status === "LIBUR") posLibur++;
      else if (
        att.status === "IZIN" ||
        att.status === "SAKIT" ||
        att.status === "CUTI"
      ) {
        posIzin++;
      }
    }

    return {
      id: pos.id,
      name: pos.name,
      total: posEmployees.length,
      hadir: posHadir,
      terlambat: posTerlambat,
      izin: posIzin,
      alpha: posAlpha,
      libur: posLibur,
      belumAbsen: Math.max(
        0,
        posEmployees.length -
          (posHadir + posTerlambat + posIzin + posAlpha + posLibur)
      ),
    };
  });

  // Daftar karyawan yang belum absen hari ini (kecuali yang sedang jadwal libur rutin)
  const absentToday = employees
    .filter((e) => !attByUser.has(e.id) && !isHolidayForEmployee(e))
    .map((e) => ({
      id: e.id,
      nik: e.nik,
      name: e.name,
      position: e.position?.name ?? "-",
      shift: e.shift?.name ?? "-",
      site: e.site?.name ?? "-",
    }));

  // Top 3 karyawan outsourcing yang masuk paling cepat hari ini
  const fastestCheckIns = todayAttendances
    .filter(
      (att) =>
        att.user.role === "OUTSOURCING" &&
        att.checkInTime !== null &&
        (att.status === "HADIR" || att.status === "TERLAMBAT")
    )
    .sort((a, b) => {
      const timeA = a.checkInTime ? new Date(a.checkInTime).getTime() : Infinity;
      const timeB = b.checkInTime ? new Date(b.checkInTime).getTime() : Infinity;
      return timeA - timeB;
    })
    .slice(0, 3)
    .map((att, index) => ({
      rank: index + 1,
      id: att.id,
      userId: att.user.id,
      nik: att.user.nik,
      name: att.user.name,
      gender: att.user.gender,
      avatarUrl: att.user.avatarUrl,
      position: att.user.position?.name ?? "-",
      shiftName: att.shift?.name ?? "-",
      shiftStartTime: att.shift?.startTime ?? null,
      checkInTime: att.checkInTime,
      status: att.status,
      isWfh: att.isWfh,
      isOutsideRadius: att.isOutsideRadius,
    }));

  return NextResponse.json({
    todayDate: getWibDateString(now),
    stats: {
      totalEmployees: employees.length,
      hadir: hadirCount,
      terlambat: terlambatCount,
      izin: izinCount,
      alpha: alphaCount,
      belumAbsen: belumAbsenCount,
      pendingLeaves: pendingLeavesCount,
      deviceMismatchCount,
    },
    fastestCheckIns,
    positionBreakdown,
    recentAttendances: todayAttendances.slice(0, 12),
    absentToday,
  });
}
