import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getWibDateString, parseDateOnly } from "@/lib/time";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "OUTSOURCING") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const monthParam =
    searchParams.get("month") || getWibDateString(new Date()).slice(0, 7);

  if (!/^\d{4}-\d{2}$/.test(monthParam)) {
    return NextResponse.json(
      { error: "Format bulan harus YYYY-MM." },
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

  const [user, records] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        shift: { select: { name: true } },
        position: { select: { offDays: true } },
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
      },
      orderBy: { date: "desc" },
    }),
  ]);

  return NextResponse.json({
    month: monthParam,
    shiftName: user?.shift?.name ?? null,
    offDays: user?.position?.offDays ?? null,
    records,
  });
}
