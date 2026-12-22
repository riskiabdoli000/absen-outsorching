import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { processAlphaForRange } from "@/lib/auto-alpha";
import { getWibDateString, parseValidDateOnly } from "@/lib/time";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const today = getWibDateString(new Date());
  const startDateStr = searchParams.get("startDate") || today;
  const endDateStr = searchParams.get("endDate") || startDateStr;
  const positionIdRaw = searchParams.get("positionId");

  const startDate = parseValidDateOnly(startDateStr);
  const endDate = parseValidDateOnly(endDateStr);
  if (!startDate || !endDate) {
    return NextResponse.json(
      { error: "Format tanggal harus YYYY-MM-DD." },
      { status: 400 }
    );
  }
  if (endDate < startDate) {
    return NextResponse.json(
      { error: "Tanggal akhir tidak boleh lebih awal dari tanggal mulai." },
      { status: 400 }
    );
  }

  let positionId: number | null = null;
  if (positionIdRaw && positionIdRaw !== "all") {
    positionId = Number(positionIdRaw);
    if (!Number.isInteger(positionId) || positionId <= 0) {
      return NextResponse.json(
        { error: "Filter jabatan tidak valid." },
        { status: 400 }
      );
    }
  }

  const onlyFinishedShifts = searchParams.get("onlyFinished") === "true";

  const preview = await processAlphaForRange({
    startDateStr,
    endDateStr,
    positionId,
    onlyFinishedShifts,
    dryRun: true,
    isManual: true,
  });

  return NextResponse.json(preview);
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const today = getWibDateString(new Date());
    const startDateStr = String(body.startDate || today);
    const endDateStr = String(body.endDate || startDateStr);
    let positionId: number | null = null;
    if (body.positionId && body.positionId !== "all") {
      positionId = Number(body.positionId);
      if (!Number.isInteger(positionId) || positionId <= 0) {
        return NextResponse.json(
          { error: "Filter jabatan tidak valid." },
          { status: 400 }
        );
      }
    }
    const onlyFinishedShifts = Boolean(body.onlyFinishedShifts);

    const startDate = parseValidDateOnly(startDateStr);
    const endDate = parseValidDateOnly(endDateStr);
    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: "Format tanggal tidak valid (YYYY-MM-DD)." },
        { status: 400 }
      );
    }
    if (endDate < startDate) {
      return NextResponse.json(
        { error: "Tanggal akhir tidak boleh lebih awal dari tanggal mulai." },
        { status: 400 }
      );
    }

    if (startDateStr > today) {
      return NextResponse.json(
        { error: "Tidak dapat menandai ALPHA untuk tanggal yang akan datang." },
        { status: 400 }
      );
    }

    const result = await processAlphaForRange({
      startDateStr,
      endDateStr,
      positionId,
      onlyFinishedShifts,
      dryRun: false,
      isManual: true,
    });

    return NextResponse.json({
      success: true,
      createdCount: result.createdCount,
      skippedHolidayCount: result.skippedHolidayCount,
      startDate: result.startDate,
      endDate: result.endDate,
      message:
        result.createdCount > 0
          ? `${result.createdCount} catatan ketidakhadiran berhasil ditandai ALPHA.`
          : "Tidak ada karyawan yang perlu ditandai ALPHA pada rentang tanggal ini.",
    });
  } catch (error) {
    console.error("Mark alpha error:", error);
    return NextResponse.json(
      { error: "Gagal memproses penandaan ALPHA massal." },
      { status: 500 }
    );
  }
}
