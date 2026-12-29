import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { getWibDateString, isValidMonthString } from "@/lib/time";
import { getMonthlyReportData } from "@/lib/monthly-report";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const monthParam =
    searchParams.get("month") || getWibDateString(new Date()).slice(0, 7);
  const dayParam = searchParams.get("day");
  const siteId = searchParams.get("siteId");
  const positionId = searchParams.get("positionId");

  if (!isValidMonthString(monthParam)) {
    return NextResponse.json(
      { error: "Format bulan harus YYYY-MM (01-12)." },
      { status: 400 }
    );
  }

  const report = await getMonthlyReportData({
    monthParam,
    dayParam,
    siteId,
    positionId,
  });

  return NextResponse.json({
    month: report.month,
    day: report.day,
    periodLabel: report.periodLabel,
    rows: report.rows,
  });
}
