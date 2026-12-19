import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";
import {
  calculateWorkMinutes,
  getWibDateString,
  parseDateOnly,
} from "@/lib/time";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const monthParam =
    searchParams.get("month") || getWibDateString(new Date()).slice(0, 7);
  const siteId = searchParams.get("siteId");
  const positionId = searchParams.get("positionId");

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

  const userWhere: Prisma.UserWhereInput = {
    role: "OUTSOURCING",
    isActive: true,
  };
  if (siteId && siteId !== "all") userWhere.siteId = Number(siteId);
  if (positionId && positionId !== "all") {
    userWhere.positionId = Number(positionId);
  }

  const users = await prisma.user.findMany({
    where: userWhere,
    select: {
      id: true,
      nik: true,
      name: true,
      gender: true,
      companyName: true,
      position: { select: { id: true, name: true } },
      site: { select: { id: true, name: true } },
      shift: { select: { id: true, name: true } },
      attendances: {
        where: {
          date: {
            gte: monthStart,
            lt: monthEnd,
          },
        },
      },
    },
    orderBy: [{ position: { name: "asc" } }, { name: "asc" }],
  });

  const rows = users.map((u) => {
    let hadir = 0;
    let terlambat = 0;
    let izin = 0;
    let sakit = 0;
    let cuti = 0;
    let alpha = 0;
    let totalWorkMinutes = 0;

    for (const att of u.attendances) {
      if (att.status === "HADIR") hadir++;
      else if (att.status === "TERLAMBAT") terlambat++;
      else if (att.status === "IZIN") izin++;
      else if (att.status === "SAKIT") sakit++;
      else if (att.status === "CUTI") cuti++;
      else if (att.status === "ALPHA") alpha++;

      totalWorkMinutes += calculateWorkMinutes(
        att.checkInTime,
        att.checkOutTime
      );
    }

    return {
      userId: u.id,
      nik: u.nik,
      name: u.name,
      gender: u.gender,
      companyName: u.companyName ?? "-",
      position: u.position?.name ?? "-",
      site: u.site?.name ?? "-",
      shift: u.shift?.name ?? "-",
      hadir,
      terlambat,
      totalMasuk: hadir + terlambat,
      izin,
      sakit,
      cuti,
      alpha,
      totalWorkMinutes,
    };
  });

  return NextResponse.json({ month: monthParam, rows });
}
