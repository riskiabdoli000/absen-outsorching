import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";
import { isValidTimeHHMM } from "@/lib/time";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const positionId = Number(id);
  if (!Number.isInteger(positionId) || positionId <= 0) {
    return NextResponse.json(
      { error: "ID jabatan tidak valid." },
      { status: 400 }
    );
  }

  try {
    const body = await request.json();
    const dayOfWeek = Number(body.dayOfWeek);
    const mode = body.mode === "CUSTOM_TIME" ? "CUSTOM_TIME" : "EARLY_OUT";
    const notes = body.notes ? String(body.notes).trim().slice(0, 150) : null;

    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
      return NextResponse.json(
        { error: "Hari tidak valid (harus 0-6)." },
        { status: 400 }
      );
    }

    const posExists = await prisma.position.findUnique({
      where: { id: positionId },
      select: { id: true },
    });
    if (!posExists) {
      return NextResponse.json(
        { error: "Data jabatan tidak ditemukan." },
        { status: 404 }
      );
    }

    let earlyOutMinutes: number | null = null;
    let customStartTime: string | null = null;
    let customEndTime: string | null = null;

    if (mode === "EARLY_OUT") {
      const mins = Number(body.earlyOutMinutes);
      if (!Number.isInteger(mins) || mins < 1 || mins > 480) {
        return NextResponse.json(
          {
            error:
              "Selisih pulang lebih cepat harus antara 1 sampai 480 menit.",
          },
          { status: 400 }
        );
      }
      earlyOutMinutes = mins;
    } else {
      const rawStart = body.customStartTime
        ? String(body.customStartTime).trim()
        : "";
      const rawEnd = body.customEndTime
        ? String(body.customEndTime).trim()
        : "";

      if (!rawStart && !rawEnd) {
        return NextResponse.json(
          {
            error:
              "Isi minimal salah satu Jam Masuk Khusus atau Jam Pulang Khusus.",
          },
          { status: 400 }
        );
      }
      if (rawStart && !isValidTimeHHMM(rawStart)) {
        return NextResponse.json(
          { error: "Format Jam Masuk Khusus tidak valid (HH:mm)." },
          { status: 400 }
        );
      }
      if (rawEnd && !isValidTimeHHMM(rawEnd)) {
        return NextResponse.json(
          { error: "Format Jam Pulang Khusus tidak valid (HH:mm)." },
          { status: 400 }
        );
      }

      customStartTime = rawStart || null;
      customEndTime = rawEnd || null;
    }

    const schedule = await prisma.positionWorkSchedule.upsert({
      where: {
        positionId_dayOfWeek: {
          positionId,
          dayOfWeek,
        },
      },
      update: {
        mode,
        earlyOutMinutes,
        customStartTime,
        customEndTime,
        notes,
      },
      create: {
        positionId,
        dayOfWeek,
        mode,
        earlyOutMinutes,
        customStartTime,
        customEndTime,
        notes,
      },
    });

    const workSchedules = await prisma.positionWorkSchedule.findMany({
      where: { positionId },
      orderBy: { dayOfWeek: "asc" },
    });

    return NextResponse.json({ schedule, workSchedules });
  } catch (error) {
    console.error("Save position work schedule error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan jadwal jam kerja khusus." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const positionId = Number(id);
  if (!Number.isInteger(positionId) || positionId <= 0) {
    return NextResponse.json(
      { error: "ID jabatan tidak valid." },
      { status: 400 }
    );
  }

  try {
    const queryDay = request.nextUrl.searchParams.get("dayOfWeek");
    const body =
      queryDay === null ? await request.json().catch(() => ({})) : {};
    const dayOfWeek = Number(queryDay ?? body.dayOfWeek);

    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
      return NextResponse.json(
        { error: "Parameter hari (dayOfWeek) tidak valid." },
        { status: 400 }
      );
    }

    await prisma.positionWorkSchedule.deleteMany({
      where: { positionId, dayOfWeek },
    });

    const workSchedules = await prisma.positionWorkSchedule.findMany({
      where: { positionId },
      orderBy: { dayOfWeek: "asc" },
    });

    return NextResponse.json({ success: true, workSchedules });
  } catch (error) {
    console.error("Delete position work schedule error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus jadwal jam kerja khusus." },
      { status: 500 }
    );
  }
}
