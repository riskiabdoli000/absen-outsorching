import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";
import { getTodayDateOnly, getWibDateString } from "@/lib/time";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const now = new Date();
  const todayDate = getTodayDateOnly(now);

  const [employees, todayAttendances, pendingLeavesCount, positions] =
    await Promise.all([
      prisma.user.findMany({
        where: { role: "OUTSOURCING", isActive: true },
        include: {
          position: { select: { id: true, name: true } },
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
  let deviceMismatchCount = 0;

  const attByUser = new Map(todayAttendances.map((a) => [a.userId, a]));

  for (const att of todayAttendances) {
    if (att.isDeviceMismatch) deviceMismatchCount++;
    if (att.status === "HADIR") hadirCount++;
    else if (att.status === "TERLAMBAT") terlambatCount++;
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
    employees.length - (hadirCount + terlambatCount + izinCount)
  );

  // Breakdown per jabatan
  const positionBreakdown = positions.map((pos) => {
    const posEmployees = employees.filter((e) => e.positionId === pos.id);
    let posHadir = 0;
    let posTerlambat = 0;
    let posIzin = 0;

    for (const emp of posEmployees) {
      const att = attByUser.get(emp.id);
      if (!att) continue;
      if (att.status === "HADIR") posHadir++;
      else if (att.status === "TERLAMBAT") posTerlambat++;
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
      belumAbsen: Math.max(
        0,
        posEmployees.length - (posHadir + posTerlambat + posIzin)
      ),
    };
  });

  // Daftar karyawan yang belum absen hari ini
  const absentToday = employees
    .filter((e) => !attByUser.has(e.id))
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
