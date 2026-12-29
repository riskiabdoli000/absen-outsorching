import { Prisma } from "@prisma/client";
import { ensureAutoAlphaSynced } from "@/lib/auto-alpha";
import { prisma } from "@/lib/prisma";
import {
  calculateWorkMinutes,
  getWibDateString,
  isValidMonthString,
  parseDateOnly,
} from "@/lib/time";

export interface MonthlyReportRow {
  userId: number;
  nik: string;
  name: string;
  gender: "LAKI_LAKI" | "PEREMPUAN" | null;
  avatarUrl: string | null;
  companyName: string;
  position: string;
  site: string;
  shift: string;
  hadir: number;
  terlambat: number;
  totalMasuk: number;
  izin: number;
  sakit: number;
  cuti: number;
  libur: number;
  alpha: number;
  totalWorkMinutes: number;
}

export interface MonthlyReportTotals {
  hadir: number;
  terlambat: number;
  totalMasuk: number;
  izin: number;
  sakit: number;
  cuti: number;
  libur: number;
  alpha: number;
  totalWorkMinutes: number;
}

export interface MonthlyReportResult {
  month: string;
  day: string;
  monthTitle: string;
  periodLabel: string;
  periodSlug: string;
  siteLabel: string;
  siteAddress: string;
  positionLabel: string;
  rows: MonthlyReportRow[];
  totals: MonthlyReportTotals;
}

export function formatReportMonthTitle(monthStr: string): string {
  const [y, m] = monthStr.split("-").map(Number);
  if (!y || !m) return monthStr;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("id-ID", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  });
}

export function formatReportDayTitle(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("id-ID", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatShiftDisplay(position: string, shift: string): string {
  return position.toLowerCase().includes("security")
    ? "Rolling Shift (Pagi / Malam)"
    : shift;
}

export async function getMonthlyReportData(params: {
  monthParam?: string | null;
  dayParam?: string | null;
  siteId?: string | null;
  positionId?: string | null;
  search?: string | null;
}): Promise<MonthlyReportResult> {
  await ensureAutoAlphaSynced();

  const month =
    params.monthParam && isValidMonthString(params.monthParam)
      ? params.monthParam
      : getWibDateString(new Date()).slice(0, 7);

  const [yearStr, monthStr] = month.split("-");
  const year = Number(yearStr);
  const monthNum = Number(monthStr);
  const maxDaysInMonth = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();

  const rawDay = params.dayParam?.trim() ?? "";
  let day = "all";
  let targetDate: Date | null = null;
  if (rawDay && rawDay !== "all" && /^\d{1,2}$/.test(rawDay)) {
    const parsedDay = Number(rawDay);
    if (Number.isInteger(parsedDay) && parsedDay >= 1 && parsedDay <= maxDaysInMonth) {
      day = String(parsedDay).padStart(2, "0");
      targetDate = parseDateOnly(`${yearStr}-${monthStr}-${day}`);
    }
  }

  const monthStart = parseDateOnly(`${yearStr}-${monthStr}-01`);
  const nextMonth = monthNum === 12 ? 1 : monthNum + 1;
  const nextYear = monthNum === 12 ? year + 1 : year;
  const monthEnd = parseDateOnly(
    `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`
  );

  const siteFilterId =
    params.siteId && params.siteId !== "all" ? Number(params.siteId) : null;
  const posFilterId =
    params.positionId && params.positionId !== "all"
      ? Number(params.positionId)
      : null;

  const userWhere: Prisma.UserWhereInput = {
    role: "OUTSOURCING",
    isActive: true,
  };
  if (siteFilterId && Number.isInteger(siteFilterId)) {
    userWhere.siteId = siteFilterId;
  }
  if (posFilterId && Number.isInteger(posFilterId)) {
    userWhere.positionId = posFilterId;
  }

  const [users, selectedSite, selectedPos, primarySite] = await Promise.all([
    prisma.user.findMany({
      where: userWhere,
      select: {
        id: true,
        nik: true,
        name: true,
        gender: true,
        avatarUrl: true,
        companyName: true,
        position: { select: { id: true, name: true } },
        site: { select: { id: true, name: true } },
        shift: { select: { id: true, name: true } },
        attendances: {
          where: targetDate
            ? { date: targetDate }
            : {
                date: {
                  gte: monthStart,
                  lt: monthEnd,
                },
              },
        },
      },
      orderBy: [{ position: { name: "asc" } }, { name: "asc" }],
    }),
    siteFilterId && Number.isInteger(siteFilterId)
      ? prisma.site.findUnique({
          where: { id: siteFilterId },
          select: { name: true, clientName: true, address: true },
        })
      : null,
    posFilterId && Number.isInteger(posFilterId)
      ? prisma.position.findUnique({
          where: { id: posFilterId },
          select: { name: true },
        })
      : null,
    prisma.site.findFirst({
      where: { isActive: true },
      select: { name: true, clientName: true, address: true },
      orderBy: { id: "asc" },
    }),
  ]);

  let rows: MonthlyReportRow[] = users.map((u) => {
    let hadir = 0;
    let terlambat = 0;
    let izin = 0;
    let sakit = 0;
    let cuti = 0;
    let libur = 0;
    let alpha = 0;
    let totalWorkMinutes = 0;

    for (const att of u.attendances) {
      if (att.status === "HADIR") hadir++;
      else if (att.status === "TERLAMBAT") terlambat++;
      else if (att.status === "IZIN") izin++;
      else if (att.status === "SAKIT") sakit++;
      else if (att.status === "CUTI") cuti++;
      else if (att.status === "LIBUR") libur++;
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
      avatarUrl: u.avatarUrl,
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
      libur,
      alpha,
      totalWorkMinutes,
    };
  });

  const q = params.search?.trim().toLowerCase() ?? "";
  if (q) {
    rows = rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.nik.toLowerCase().includes(q) ||
        r.position.toLowerCase().includes(q)
    );
  }

  const totals = rows.reduce<MonthlyReportTotals>(
    (acc, r) => {
      acc.hadir += r.hadir;
      acc.terlambat += r.terlambat;
      acc.totalMasuk += r.totalMasuk;
      acc.izin += r.izin;
      acc.sakit += r.sakit;
      acc.cuti += r.cuti;
      acc.libur += r.libur;
      acc.alpha += r.alpha;
      acc.totalWorkMinutes += r.totalWorkMinutes;
      return acc;
    },
    {
      hadir: 0,
      terlambat: 0,
      totalMasuk: 0,
      izin: 0,
      sakit: 0,
      cuti: 0,
      libur: 0,
      alpha: 0,
      totalWorkMinutes: 0,
    }
  );

  const monthTitle = formatReportMonthTitle(month);
  const periodSlug = day !== "all" ? `${month}-${day}` : month;
  const periodLabel =
    day !== "all" ? formatReportDayTitle(periodSlug) : monthTitle;

  return {
    month,
    day,
    monthTitle,
    periodLabel,
    periodSlug,
    siteLabel: selectedSite
      ? `${selectedSite.clientName || selectedSite.name}`
      : "Semua Lokasi (BBPOM di Palembang)",
    siteAddress:
      selectedSite?.address ||
      primarySite?.address ||
      "Jl. Pangeran Ratu, Jakabaring, Kec. Seberang Ulu I, Kota Palembang, Sumatera Selatan",
    positionLabel: selectedPos ? selectedPos.name : "Semua Jabatan",
    rows,
    totals,
  };
}
