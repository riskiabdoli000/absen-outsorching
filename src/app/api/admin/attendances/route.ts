import { NextResponse } from "next/server";
import { AttendanceStatus, Prisma } from "@prisma/client";
import { requireAdmin, requireAdminOrEksekutif } from "@/lib/admin-guard";
import { ensureAutoAlphaSynced, processAlphaForRange } from "@/lib/auto-alpha";
import { prisma } from "@/lib/prisma";
import {
  getWibDateString,
  parseDateOnly,
  parseValidDateOnly,
  parseValidDateTime,
} from "@/lib/time";

export async function GET(request: Request) {
  const auth = await requireAdminOrEksekutif();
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

  const startDate = parseValidDateOnly(startDateStr);
  const endDate = parseValidDateOnly(endDateStr);
  if (!startDate || !endDate) {
    return NextResponse.json(
      { error: "Format tanggal mulai/sampai tidak valid (YYYY-MM-DD)." },
      { status: 400 }
    );
  }
  if (endDate < startDate) {
    return NextResponse.json(
      { error: "Tanggal akhir tidak boleh lebih awal dari tanggal mulai." },
      { status: 400 }
    );
  }

  let parsedSiteId: number | null = null;
  if (siteId && siteId !== "all") {
    parsedSiteId = Number(siteId);
    if (!Number.isInteger(parsedSiteId) || parsedSiteId <= 0) {
      return NextResponse.json(
        { error: "Filter lokasi tidak valid." },
        { status: 400 }
      );
    }
  }

  let parsedPositionId: number | null = null;
  if (positionId && positionId !== "all") {
    parsedPositionId = Number(positionId);
    if (!Number.isInteger(parsedPositionId) || parsedPositionId <= 0) {
      return NextResponse.json(
        { error: "Filter jabatan tidak valid." },
        { status: 400 }
      );
    }
  }

  const validStatuses = Object.values(AttendanceStatus) as string[];
  if (status && status !== "all" && !validStatuses.includes(status)) {
    return NextResponse.json(
      { error: "Filter status absensi tidak valid." },
      { status: 400 }
    );
  }

  // Jika filter Status = ALPHA dipilih, sinkronkan rentang tanggal yang difilter (shift selesai, non-libur)
  if (status === "ALPHA") {
    await processAlphaForRange({
      startDateStr,
      endDateStr,
      positionId: parsedPositionId,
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
      gte: startDate,
      lte: endDate,
    },
  };

  if (parsedSiteId !== null) {
    where.siteId = parsedSiteId;
  }
  if (status && status !== "all") {
    where.status = status as AttendanceStatus;
  }

  const userFilter: Prisma.UserWhereInput = {};
  if (parsedPositionId !== null) {
    userFilter.positionId = parsedPositionId;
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

  const carryOverWhere: Prisma.AttendanceWhereInput = {
    date: {
      gte: new Date(startDate.getTime() - 86400000),
      lt: endDate,
    },
    checkInTime: { not: null },
    shift: { isOvernight: true },
    status: { in: ["HADIR", "TERLAMBAT"] },
    ...(parsedSiteId !== null ? { siteId: parsedSiteId } : {}),
    ...(Object.keys(userFilter).length > 0 ? { user: userFilter } : {}),
  };

  const [
    totalCount,
    groupedStatus,
    dinasCount,
    deviceMismatchCount,
    rawCarryOvers,
  ] = await Promise.all([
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
    !exportAll && (!status || status === "all" || status === "HADIR" || status === "TERLAMBAT")
      ? prisma.attendance.findMany({
          where: carryOverWhere,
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
        })
      : Promise.resolve([]),
  ]);

  const overnightCarryOvers = rawCarryOvers.filter((r) => {
    const startWib = r.date.toISOString().slice(0, 10);
    if (r.checkOutTime) {
      const outWib = getWibDateString(r.checkOutTime);
      return outWib >= startDateStr && outWib <= endDateStr && outWib !== startWib;
    }
    const nextWib = new Date(r.date.getTime() + 86400000)
      .toISOString()
      .slice(0, 10);
    return nextWib >= startDateStr && nextWib <= endDateStr;
  });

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
    overnightCarryOvers,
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
    const dateStr = String(body.date ?? "").trim();
    const rawStatus = body.status ?? "HADIR";
    const validStatuses = Object.values(AttendanceStatus) as string[];
    if (typeof rawStatus !== "string" || !validStatuses.includes(rawStatus)) {
      return NextResponse.json(
        { error: "Status absensi tidak valid." },
        { status: 400 }
      );
    }
    const status = rawStatus as AttendanceStatus;
    const notes = body.notes ? String(body.notes).trim() : null;

    let checkInTime: Date | null = null;
    if (body.checkInTime) {
      checkInTime = parseValidDateTime(body.checkInTime);
      if (!checkInTime) {
        return NextResponse.json(
          { error: "Format waktu check-in tidak valid." },
          { status: 400 }
        );
      }
    }

    let checkOutTime: Date | null = null;
    if (body.checkOutTime) {
      checkOutTime = parseValidDateTime(body.checkOutTime);
      if (!checkOutTime) {
        return NextResponse.json(
          { error: "Format waktu check-out tidak valid." },
          { status: 400 }
        );
      }
    }

    if (!Number.isInteger(userId) || userId <= 0 || !dateStr) {
      return NextResponse.json(
        { error: "Karyawan dan tanggal wajib dipilih." },
        { status: 400 }
      );
    }

    const dateOnly = parseValidDateOnly(dateStr);
    if (!dateOnly) {
      return NextResponse.json(
        { error: "Format tanggal absensi tidak valid (YYYY-MM-DD)." },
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
