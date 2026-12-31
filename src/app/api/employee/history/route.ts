import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getWibDateString, isValidMonthString, parseDateOnly } from "@/lib/time";
import { getResolvedHolidayMapForYears } from "@/lib/holiday-sync";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "OUTSOURCING") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const monthParam =
    searchParams.get("month") || getWibDateString(new Date()).slice(0, 7);

  if (!isValidMonthString(monthParam)) {
    return NextResponse.json(
      { error: "Format bulan harus YYYY-MM (01-12)." },
      { status: 400 }
    );
  }

  const [yearStr, monthStr] = monthParam.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const monthStart = parseDateOnly(`${yearStr}-${monthStr}-01`);
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const monthEnd = parseDateOnly(
    `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`
  );

  const [user, records, holidayMap] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        shift: { select: { name: true } },
        position: { select: { name: true, offDays: true } },
      },
    }),
    prisma.attendance.findMany({
      where: {
        userId: session.userId,
        date: {
          gte: monthStart,
          lt: monthEnd,
        },
      },
      include: {
        site: { select: { id: true, name: true } },
        shift: { select: { id: true, name: true, startTime: true, endTime: true } },
        logbook: {
          include: {
            photos: { orderBy: { sortOrder: "asc" } },
          },
        },
      },
      orderBy: { date: "desc" },
    }),
    getResolvedHolidayMapForYears([year]),
  ]);

  return NextResponse.json({
    month: monthParam,
    shiftName: user?.shift?.name ?? null,
    positionName: user?.position?.name ?? null,
    offDays: user?.position?.offDays ?? null,
    records,
    holidayMap,
  });
}
