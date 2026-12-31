import { NextRequest, NextResponse } from "next/server";
import { requireAdminOrEksekutif } from "@/lib/admin-guard";
import { ensureAutoAlphaSynced } from "@/lib/auto-alpha";
import { prisma } from "@/lib/prisma";
import {
  getTodayDateOnly,
  getWibDateString,
  parseDateOnly,
  parseValidDateOnly,
} from "@/lib/time";
import { getPositionHolidayToday } from "@/lib/holidays";
import { getResolvedHolidayMapForDates } from "@/lib/holiday-sync";

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const MONTH_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export async function GET(request: NextRequest) {
  const auth = await requireAdminOrEksekutif();
  if (auth.errorResponse) return auth.errorResponse;

  await ensureAutoAlphaSynced();

  const now = new Date();
  const todayStr = getWibDateString(now);
  const [defaultYearStr, defaultMonthStr, defaultDayStr] = todayStr.split("-");
  const todayDate = getTodayDateOnly(now);

  const { searchParams } = new URL(request.url);
  const rawYear = searchParams.get("chartYear") || defaultYearStr;
  const parsedYear = /^\d{4}$/.test(rawYear)
    ? Number(rawYear)
    : Number(defaultYearStr);
  const chartYear =
    Number.isInteger(parsedYear) && parsedYear >= 2020 && parsedYear <= 2100
      ? parsedYear
      : Number(defaultYearStr);

  const rawMonth = searchParams.get("chartMonth") ?? defaultMonthStr;
  const chartMonth =
    rawMonth === "all"
      ? "all"
      : /^(0[1-9]|1[0-2])$/.test(rawMonth)
        ? rawMonth
        : defaultMonthStr;

  const rawDay = searchParams.get("chartDay") ?? defaultDayStr;
  let chartDay =
    chartMonth === "all" || rawDay === "all"
      ? "all"
      : /^(0[1-9]|[12]\d|3[01])$/.test(rawDay)
        ? rawDay
        : defaultDayStr;

  if (chartMonth !== "all" && chartDay !== "all") {
    const maxDays = new Date(
      Date.UTC(chartYear, Number(chartMonth), 0)
    ).getUTCDate();
    if (Number(chartDay) > maxDays) {
      chartDay = String(maxDays).padStart(2, "0");
    }
  }

  const rawChartPosId = searchParams.get("chartPositionId") ?? "all";
  const parsedChartPosId =
    rawChartPosId !== "all" ? Number(rawChartPosId) : null;
  const chartPositionId =
    parsedChartPosId !== null &&
    Number.isInteger(parsedChartPosId) &&
    parsedChartPosId > 0
      ? parsedChartPosId
      : null;

  const weekStartDate = parseDateOnly(
    getWibDateString(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000))
  );

  const [
    holidayMap,
    employees,
    todayAttendances,
    pendingLeavesCount,
    positions,
    weeklyGrouped,
  ] = await Promise.all([
    getResolvedHolidayMapForDates([todayStr, `${chartYear}-01-01`]),
    prisma.user.findMany({
      where: { role: "OUTSOURCING", isActive: true },
      include: {
        position: { select: { id: true, name: true, offDays: true } },
        site: { select: { id: true, name: true } },
        shift: {
          select: { id: true, name: true, startTime: true, endTime: true },
        },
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
    prisma.attendance.groupBy({
      by: ["date", "status"],
      where: {
        date: { gte: weekStartDate, lte: todayDate },
        user: { role: "OUTSOURCING", isActive: true },
      },
      _count: { _all: true },
    }),
  ]);

  let hadirCount = 0;
  let terlambatCount = 0;
  let izinCount = 0;
  let alphaCount = 0;
  let deviceMismatchCount = 0;

  const attByUser = new Map(todayAttendances.map((a) => [a.userId, a]));

  const secWorkingTodayCount = todayAttendances.filter((a) => {
    const isSec = (a.user?.position?.name ?? "")
      .toLowerCase()
      .includes("security");
    const isWorking =
      a.status === "HADIR" ||
      a.status === "TERLAMBAT" ||
      a.status === "IZIN" ||
      a.status === "SAKIT" ||
      a.status === "CUTI";
    return isSec && isWorking;
  }).length;

  const isHolidayForEmployee = (emp: (typeof employees)[number]) => {
    const baseHoliday = getPositionHolidayToday(
      emp.position?.offDays,
      now,
      emp.position?.name,
      holidayMap
    ).isHoliday;
    if (baseHoliday) return true;
    const isSecurity = (emp.position?.name ?? "")
      .toLowerCase()
      .includes("security");
    // Jika kuota harian Security (2 Pagi + 2 Malam = 4 orang) sudah terpenuhi,
    // personel Security lainnya otomatis dihitung sedang Libur (bukan Belum Absen).
    return isSecurity && secWorkingTodayCount >= 4;
  };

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

  const DAY_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const weeklyTrendMap = new Map<
    string,
    { hadir: number; terlambat: number; izin: number; libur: number; alpha: number }
  >();

  for (const row of weeklyGrouped) {
    const dateKey = row.date.toISOString().slice(0, 10);
    const entry = weeklyTrendMap.get(dateKey) ?? {
      hadir: 0,
      terlambat: 0,
      izin: 0,
      libur: 0,
      alpha: 0,
    };
    const c = row._count._all;
    if (row.status === "HADIR") entry.hadir += c;
    else if (row.status === "TERLAMBAT") entry.terlambat += c;
    else if (
      row.status === "IZIN" ||
      row.status === "SAKIT" ||
      row.status === "CUTI"
    ) {
      entry.izin += c;
    } else if (row.status === "LIBUR") entry.libur += c;
    else if (row.status === "ALPHA") entry.alpha += c;
    weeklyTrendMap.set(dateKey, entry);
  }

  const weeklyTrend = Array.from({ length: 7 }, (_, i) => {
    const offset = 6 - i;
    const d = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
    const dateStr = getWibDateString(d);
    const dow = parseDateOnly(dateStr).getUTCDay();
    const [, mm, dd] = dateStr.split("-");
    const vals = weeklyTrendMap.get(dateStr) ?? {
      hadir: 0,
      terlambat: 0,
      izin: 0,
      libur: 0,
      alpha: 0,
    };
    return {
      dateStr,
      dayLabel: DAY_SHORT[dow],
      shortDate: `${dd}/${mm}`,
      ...vals,
    };
  });

  // Hitung data Grafik Batang & Pie sesuai filter (chartYear, chartMonth, chartDay, chartPositionId)
  const scopedEmployees = chartPositionId
    ? employees.filter((e) => e.positionId === chartPositionId)
    : employees;
  const selectedPositionObj = chartPositionId
    ? positions.find((p) => p.id === chartPositionId) ?? null
    : null;
  const positionLabel = selectedPositionObj
    ? selectedPositionObj.name
    : "Semua Jabatan";

  const chartUserWhere = {
    role: "OUTSOURCING" as const,
    isActive: true,
    ...(chartPositionId ? { positionId: chartPositionId } : {}),
  };

  let chartMode: "DAILY_7" | "WEEKLY_MONTH" | "MONTHLY_YEAR" = "DAILY_7";
  let chartStartStr = `${chartYear}-01-01`;
  let chartEndStr = `${chartYear}-12-31`;
  let pieStartStr = chartStartStr;
  let pieEndStr = chartEndStr;
  let periodLabel = `Tahun ${chartYear}`;

  if (chartMonth !== "all" && chartDay !== "all") {
    chartMode = "DAILY_7";
    const targetStr = `${chartYear}-${chartMonth}-${chartDay}`;
    const targetDate = parseValidDateOnly(targetStr) ?? todayDate;
    const targetStartDate = new Date(
      targetDate.getTime() - 6 * 24 * 60 * 60 * 1000
    );
    chartStartStr = targetStartDate.toISOString().slice(0, 10);
    chartEndStr = targetDate.toISOString().slice(0, 10);
    pieStartStr = chartEndStr;
    pieEndStr = chartEndStr;
    const monthName = MONTH_SHORT_ID[Number(chartMonth) - 1] || chartMonth;
    periodLabel = `${Number(chartDay)} ${monthName} ${chartYear}`;
  } else if (chartMonth !== "all") {
    chartMode = "WEEKLY_MONTH";
    const daysInMonth = new Date(
      Date.UTC(chartYear, Number(chartMonth), 0)
    ).getUTCDate();
    chartStartStr = `${chartYear}-${chartMonth}-01`;
    chartEndStr = `${chartYear}-${chartMonth}-${String(daysInMonth).padStart(2, "0")}`;
    pieStartStr = chartStartStr;
    pieEndStr = chartEndStr;
    periodLabel = `${MONTH_NAMES_ID[Number(chartMonth) - 1] || chartMonth} ${chartYear}`;
  }

  const chartRangeStart = parseDateOnly(chartStartStr);
  const chartRangeEnd = parseDateOnly(chartEndStr);

  const [barGrouped, pieDayAttendances] = await Promise.all([
    prisma.attendance.groupBy({
      by: ["date", "status"],
      where: {
        date: { gte: chartRangeStart, lte: chartRangeEnd },
        user: chartUserWhere,
      },
      _count: { _all: true },
    }),
    chartMode === "DAILY_7"
      ? prisma.attendance.findMany({
          where: {
            date: parseDateOnly(pieStartStr),
            user: chartUserWhere,
          },
          select: {
            userId: true,
            status: true,
          },
        })
      : Promise.resolve(null),
  ]);

  const dateCountsMap = new Map<
    string,
    { hadir: number; terlambat: number; izin: number; libur: number; alpha: number }
  >();

  for (const row of barGrouped) {
    const k = row.date.toISOString().slice(0, 10);
    const entry = dateCountsMap.get(k) ?? {
      hadir: 0,
      terlambat: 0,
      izin: 0,
      libur: 0,
      alpha: 0,
    };
    const c = row._count._all;
    if (row.status === "HADIR") entry.hadir += c;
    else if (row.status === "TERLAMBAT") entry.terlambat += c;
    else if (
      row.status === "IZIN" ||
      row.status === "SAKIT" ||
      row.status === "CUTI"
    ) {
      entry.izin += c;
    } else if (row.status === "LIBUR") entry.libur += c;
    else if (row.status === "ALPHA") entry.alpha += c;
    dateCountsMap.set(k, entry);
  }

  const bars: Array<{
    key: string;
    label: string;
    subLabel: string;
    tooltipTitle: string;
    isHighlight: boolean;
    hadir: number;
    terlambat: number;
    izin: number;
    libur: number;
    alpha: number;
  }> = [];

  if (chartMode === "DAILY_7") {
    const endDate = parseDateOnly(chartEndStr);
    for (let i = 6; i >= 0; i--) {
      const d = new Date(endDate.getTime() - i * 24 * 60 * 60 * 1000);
      const dStr = d.toISOString().slice(0, 10);
      const dow = d.getUTCDay();
      const [, mm, dd] = dStr.split("-");
      const vals = dateCountsMap.get(dStr) ?? {
        hadir: 0,
        terlambat: 0,
        izin: 0,
        libur: 0,
        alpha: 0,
      };
      bars.push({
        key: dStr,
        label: DAY_SHORT[dow],
        subLabel: `${dd}/${mm}`,
        tooltipTitle: `${DAY_SHORT[dow]}, ${dd}/${mm}/${dStr.slice(0, 4)}`,
        isHighlight: dStr === chartEndStr,
        ...vals,
      });
    }
  } else if (chartMode === "WEEKLY_MONTH") {
    const daysInMonth = new Date(
      Date.UTC(chartYear, Number(chartMonth), 0)
    ).getUTCDate();
    const weekRanges = [
      [1, 7],
      [8, 14],
      [15, 21],
      [22, 28],
      ...(daysInMonth > 28 ? [[29, daysInMonth]] : []),
    ];
    for (let wIdx = 0; wIdx < weekRanges.length; wIdx++) {
      const [startDay, endDay] = weekRanges[wIdx];
      const agg = { hadir: 0, terlambat: 0, izin: 0, libur: 0, alpha: 0 };
      for (let dNum = startDay; dNum <= endDay; dNum++) {
        const dStr = `${chartYear}-${chartMonth}-${String(dNum).padStart(2, "0")}`;
        const v = dateCountsMap.get(dStr);
        if (v) {
          agg.hadir += v.hadir;
          agg.terlambat += v.terlambat;
          agg.izin += v.izin;
          agg.libur += v.libur;
          agg.alpha += v.alpha;
        }
      }
      const isCurrentWeek =
        chartYear === Number(defaultYearStr) &&
        chartMonth === defaultMonthStr &&
        Number(defaultDayStr) >= startDay &&
        Number(defaultDayStr) <= endDay;
      bars.push({
        key: `w-${wIdx + 1}`,
        label: `Pekan ${wIdx + 1}`,
        subLabel: `${startDay}-${endDay}`,
        tooltipTitle: `Pekan ${wIdx + 1} (${startDay}-${endDay} ${MONTH_SHORT_ID[Number(chartMonth) - 1]})`,
        isHighlight: isCurrentWeek,
        ...agg,
      });
    }
  } else {
    for (let mNum = 1; mNum <= 12; mNum++) {
      const mStr = String(mNum).padStart(2, "0");
      const daysInM = new Date(Date.UTC(chartYear, mNum, 0)).getUTCDate();
      const agg = { hadir: 0, terlambat: 0, izin: 0, libur: 0, alpha: 0 };
      for (let dNum = 1; dNum <= daysInM; dNum++) {
        const dStr = `${chartYear}-${mStr}-${String(dNum).padStart(2, "0")}`;
        const v = dateCountsMap.get(dStr);
        if (v) {
          agg.hadir += v.hadir;
          agg.terlambat += v.terlambat;
          agg.izin += v.izin;
          agg.libur += v.libur;
          agg.alpha += v.alpha;
        }
      }
      bars.push({
        key: `m-${mStr}`,
        label: MONTH_SHORT_ID[mNum - 1],
        subLabel: String(chartYear),
        tooltipTitle: `${MONTH_NAMES_ID[mNum - 1]} ${chartYear}`,
        isHighlight:
          chartYear === Number(defaultYearStr) && mStr === defaultMonthStr,
        ...agg,
      });
    }
  }

  let pieData = {
    hadir: 0,
    terlambat: 0,
    izin: 0,
    libur: 0,
    alpha: 0,
    belumAbsen: 0,
  };

  if (chartMode === "DAILY_7" && pieDayAttendances) {
    const dayAttSet = new Set(pieDayAttendances.map((a) => a.userId));
    const targetDayRef = parseDateOnly(pieStartStr);
    for (const a of pieDayAttendances) {
      if (a.status === "HADIR") pieData.hadir++;
      else if (a.status === "TERLAMBAT") pieData.terlambat++;
      else if (
        a.status === "IZIN" ||
        a.status === "SAKIT" ||
        a.status === "CUTI"
      ) {
        pieData.izin++;
      } else if (a.status === "LIBUR") pieData.libur++;
      else if (a.status === "ALPHA") pieData.alpha++;
    }
    for (const emp of scopedEmployees) {
      if (dayAttSet.has(emp.id)) continue;
      const isHol = getPositionHolidayToday(
        emp.position?.offDays,
        targetDayRef,
        emp.position?.name,
        holidayMap
      ).isHoliday;
      if (isHol) {
        pieData.libur++;
      } else if (pieStartStr <= todayStr) {
        pieData.belumAbsen++;
      }
    }
  } else {
    for (const b of bars) {
      pieData.hadir += b.hadir;
      pieData.terlambat += b.terlambat;
      pieData.izin += b.izin;
      pieData.libur += b.libur;
      pieData.alpha += b.alpha;
    }
  }

  const pieTotalCheckIn = pieData.hadir + pieData.terlambat;
  const pieDenom =
    chartMode === "DAILY_7"
      ? scopedEmployees.length
      : pieData.hadir +
        pieData.terlambat +
        pieData.izin +
        pieData.libur +
        pieData.alpha;
  const attendanceRateScoped =
    pieDenom > 0 ? Math.round((pieTotalCheckIn / pieDenom) * 100) : 0;

  const isTodaySelected =
    chartMode === "DAILY_7" && pieStartStr === todayStr;

  const barTitle =
    chartMode === "DAILY_7"
      ? isTodaySelected
        ? "Tren Kehadiran 7 Hari Terakhir"
        : `Tren Kehadiran 7 Hari (s.d. ${periodLabel})`
      : chartMode === "WEEKLY_MONTH"
        ? `Tren Kehadiran Per Pekan (${periodLabel})`
        : `Tren Kehadiran Bulanan (${periodLabel})`;

  const pieTitle =
    chartMode === "DAILY_7"
      ? isTodaySelected
        ? "Komposisi Status Hari Ini"
        : `Komposisi Status (${periodLabel})`
      : `Komposisi Status (${periodLabel})`;

  return NextResponse.json({
    viewerRole: auth.session.role,
    todayDate: todayStr,
    positions: positions.map((p) => ({ id: p.id, name: p.name })),
    stats: {
      totalEmployees: employees.length,
      hadir: hadirCount,
      terlambat: terlambatCount,
      izin: izinCount,
      libur: liburCount,
      alpha: alphaCount,
      belumAbsen: belumAbsenCount,
      pendingLeaves: pendingLeavesCount,
      deviceMismatchCount,
    },
    weeklyTrend,
    chartData: {
      mode: chartMode,
      filters: {
        year: String(chartYear),
        month: chartMonth,
        day: chartDay,
        positionId: chartPositionId ? String(chartPositionId) : "all",
      },
      periodLabel,
      positionLabel,
      barTitle,
      barSubtitle:
        chartMode === "DAILY_7"
          ? `Rekap harian status kehadiran (${positionLabel})`
          : `Rekap akumulasi kehadiran ${periodLabel} (${positionLabel})`,
      pieTitle,
      pieSubtitle:
        chartMode === "DAILY_7"
          ? `Proporsi ${scopedEmployees.length} personel • ${periodLabel}`
          : `Akumulasi catatan absensi ${periodLabel} (${positionLabel})`,
      isSingleDay: chartMode === "DAILY_7",
      totalEmployeesScoped: scopedEmployees.length,
      attendanceRateScoped,
      bars,
      pie: pieData,
    },
    fastestCheckIns,
    positionBreakdown,
    recentAttendances: todayAttendances.slice(0, 12),
    absentToday,
  });
}
