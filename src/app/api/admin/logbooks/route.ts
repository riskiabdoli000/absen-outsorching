import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireAdminOrEksekutif } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";
import { getWibDateString, parseValidDateOnly } from "@/lib/time";

export async function GET(request: NextRequest) {
  const auth = await requireAdminOrEksekutif();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const startDateStr =
    searchParams.get("startDate") || getWibDateString(new Date());
  const endDateStr = searchParams.get("endDate") || startDateStr;
  const positionId = searchParams.get("positionId");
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

  const rawPage = Number(searchParams.get("page") ?? 1);
  const rawLimit = Number(searchParams.get("limit") ?? 18);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(100, Math.max(1, Math.floor(rawLimit)))
    : 18;

  const userFilter: Prisma.UserWhereInput = { role: "OUTSOURCING" };
  if (parsedPositionId !== null) {
    userFilter.positionId = parsedPositionId;
  }
  if (search) {
    userFilter.OR = [
      { name: { contains: search } },
      { nik: { contains: search } },
    ];
  }

  const where: Prisma.AttendanceLogbookWhereInput = {
    attendance: {
      date: {
        gte: startDate,
        lte: endDate,
      },
    },
    user: userFilter,
  };

  const checkedInNoLogbookWhere: Prisma.AttendanceWhereInput = {
    date: {
      gte: startDate,
      lte: endDate,
    },
    checkInTime: { not: null },
    status: { in: ["HADIR", "TERLAMBAT"] },
    logbook: { is: null },
    user: userFilter,
  };

  const [totalCount, withPhotosCount, pendingLogbookCount] = await Promise.all([
    prisma.attendanceLogbook.count({ where }),
    prisma.attendanceLogbook.count({
      where: {
        ...where,
        photos: { some: {} },
      },
    }),
    prisma.attendance.count({ where: checkedInNoLogbookWhere }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const page = Number.isFinite(rawPage)
    ? Math.min(totalPages, Math.max(1, Math.floor(rawPage)))
    : 1;

  const logbooks = await prisma.attendanceLogbook.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
          nik: true,
          name: true,
          gender: true,
          avatarUrl: true,
          position: { select: { id: true, name: true } },
        },
      },
      attendance: {
        select: {
          id: true,
          date: true,
          checkInTime: true,
          checkOutTime: true,
          status: true,
          isWfh: true,
          isOutsideRadius: true,
          site: { select: { id: true, name: true } },
          shift: { select: { id: true, name: true } },
        },
      },
      photos: {
        orderBy: { sortOrder: "asc" },
      },
    },
    orderBy: [{ attendance: { date: "desc" } }, { updatedAt: "desc" }],
    skip: (page - 1) * limit,
    take: limit,
  });

  return NextResponse.json({
    logbooks,
    pagination: {
      page,
      limit,
      totalCount,
      totalPages,
    },
    summary: {
      total: totalCount,
      withPhotos: withPhotosCount,
      pendingCount: pendingLogbookCount,
    },
  });
}
