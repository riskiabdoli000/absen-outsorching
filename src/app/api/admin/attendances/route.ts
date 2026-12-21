import { NextResponse } from "next/server";
import { AttendanceStatus, Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/admin-guard";
import { ensureAutoAlphaSynced, processAlphaForRange } from "@/lib/auto-alpha";
import { prisma } from "@/lib/prisma";
import { getWibDateString, parseDateOnly } from "@/lib/time";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  await ensureAutoAlphaSynced();

  const { searchParams } = new URL(request.url);
  const startDateStr =
    searchParams.get("startDate") || getWibDateString(new Date());
  const endDateStr = searchParams.get("endDate") || startDateStr;
  const siteId = searchParams.get("siteId");
  const positionId = searchParams.get("positionId");
  const status = searchParams.get("status");
  const search = searchParams.get("search")?.trim() ?? "";

  // Jika filter Status = ALPHA dipilih, sinkronkan rentang tanggal yang difilter (shift selesai, non-libur)
  if (status === "ALPHA") {
    await processAlphaForRange({
      startDateStr,
      endDateStr,
      positionId:
        positionId && positionId !== "all" ? Number(positionId) : null,
      onlyFinishedShifts: true,
      dryRun: false,
      isManual: false,
    });
  }
  const exportAll = searchParams.get("all") === "true";
  const rawPage = Number(searchParams.get("page") ?? 1);
  const rawLimit = Number(searchParams.get("limit") ?? 18);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(100, Math.max(1, Math.floor(rawLimit)))
    : 18;

  const where: Prisma.AttendanceWhereInput = {
    date: {
      gte: parseDateOnly(startDateStr),
      lte: parseDateOnly(endDateStr),
    },
  };

  if (siteId && siteId !== "all") {
    where.siteId = Number(siteId);
  }
  if (status && status !== "all") {
    where.status = status as AttendanceStatus;
  }

  const userFilter: Prisma.UserWhereInput = {};
  if (positionId && positionId !== "all") {
    userFilter.positionId = Number(positionId);
  }
  if (search) {
    userFilter.OR = [
      { name: { contains: search } },
      { nik: { contains: search } },
    ];
  }
  if (Object.keys(userFilter).length > 0) {
    where.user = userFilter;
  }

  const [totalCount, groupedStatus, dinasCount, deviceMismatchCount] =
    await Promise.all([
      prisma.attendance.count({ where }),
      prisma.attendance.groupBy({
        by: ["status"],
        where,
        _count: { _all: true },
      }),
      prisma.attendance.count({
        where: {
          ...where,
          isOutsideRadius: true,
          isWfh: false,
          status: { in: ["HADIR", "TERLAMBAT"] },
        },
      }),
      prisma.attendance.count({
        where: { ...where, isDeviceMismatch: true },
      }),
    ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const page = Number.isFinite(rawPage)
    ? Math.min(totalPages, Math.max(1, Math.floor(rawPage)))
    : 1;

  const attendances = await prisma.attendance.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
          nik: true,
          name: true,
          position: { select: { id: true, name: true } },
        },
      },
      deviceOwner: {
        select: { id: true, nik: true, name: true },
      },
      site: { select: { id: true, name: true } },
      shift: { select: { id: true, name: true, startTime: true, endTime: true } },
    },
    orderBy: [{ date: "desc" }, { checkInTime: "desc" }],
    ...(exportAll ? {} : { skip: (page - 1) * limit, take: limit }),
  });

  let hadirCount = 0;
  let terlambatCount = 0;
  for (const g of groupedStatus) {
    if (g.status === "HADIR") hadirCount = g._count._all;
    else if (g.status === "TERLAMBAT") terlambatCount = g._count._all;
  }

  return NextResponse.json({
    attendances,
    pagination: {
      page,
      limit,
      totalCount,
      totalPages,
    },
    summary: {
      total: totalCount,
      hadir: hadirCount,
      terlambat: terlambatCount,
      dinas: dinasCount,
      deviceMismatch: deviceMismatchCount,
    },
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const userId = Number(body.userId);
    const dateStr = String(body.date ?? "");
    const status = (body.status ?? "HADIR") as AttendanceStatus;
    const notes = body.notes ? String(body.notes).trim() : null;
    const checkInTime = body.checkInTime ? new Date(body.checkInTime) : null;
    const checkOutTime = body.checkOutTime ? new Date(body.checkOutTime) : null;

    if (!Number.isInteger(userId) || !dateStr) {
      return NextResponse.json(
        { error: "Karyawan dan tanggal wajib dipilih." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { siteId: true, shiftId: true },
    });

    if (!user || !user.siteId) {
      return NextResponse.json(
        { error: "Karyawan atau site penempatan tidak ditemukan." },
        { status: 400 }
      );
    }

    const dateOnly = parseDateOnly(dateStr);

    const record = await prisma.attendance.upsert({
      where: {
        userId_date: { userId, date: dateOnly },
      },
      update: {
        status,
        notes,
        checkInTime,
        checkOutTime,
        isManualCorrection: true,
      },
      create: {
        userId,
        siteId: user.siteId,
        shiftId: user.shiftId,
        date: dateOnly,
        status,
        notes,
        checkInTime,
        checkOutTime,
        isManualCorrection: true,
      },
      include: {
        user: {
          select: {
            id: true,
            nik: true,
            name: true,
            position: { select: { id: true, name: true } },
          },
        },
        site: { select: { id: true, name: true } },
        shift: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ attendance: record });
  } catch (error) {
    console.error("Manual attendance error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan absensi manual." },
      { status: 500 }
    );
  }
}
