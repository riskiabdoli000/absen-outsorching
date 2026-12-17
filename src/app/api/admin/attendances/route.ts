import { NextResponse } from "next/server";
import { AttendanceStatus, Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";
import { getWibDateString, parseDateOnly } from "@/lib/time";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const startDateStr =
    searchParams.get("startDate") || getWibDateString(new Date());
  const endDateStr = searchParams.get("endDate") || startDateStr;
  const siteId = searchParams.get("siteId");
  const positionId = searchParams.get("positionId");
  const status = searchParams.get("status");
  const search = searchParams.get("search")?.trim() ?? "";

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
      site: { select: { id: true, name: true } },
      shift: { select: { id: true, name: true, startTime: true, endTime: true } },
    },
    orderBy: [{ date: "desc" }, { checkInTime: "desc" }],
  });

  return NextResponse.json({ attendances });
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
