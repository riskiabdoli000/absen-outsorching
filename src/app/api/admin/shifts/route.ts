import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";
import { isValidTimeHHMM } from "@/lib/time";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const shifts = await prisma.shift.findMany({
    include: {
      _count: { select: { users: true } },
    },
    orderBy: { startTime: "asc" },
  });

  return NextResponse.json({ shifts });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const startTime = String(body.startTime ?? "").trim();
    const endTime = String(body.endTime ?? "").trim();
    const isOvernight = Boolean(body.isOvernight);
    const lateToleranceMinutes = Number(body.lateToleranceMinutes ?? 15);

    if (!name || !startTime || !endTime) {
      return NextResponse.json(
        { error: "Nama shift, jam masuk, dan jam pulang wajib diisi." },
        { status: 400 }
      );
    }

    if (!isValidTimeHHMM(startTime) || !isValidTimeHHMM(endTime)) {
      return NextResponse.json(
        { error: "Format jam masuk dan jam pulang harus HH:mm (contoh 07:30)." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(lateToleranceMinutes) || lateToleranceMinutes < 0) {
      return NextResponse.json(
        { error: "Toleransi keterlambatan harus berupa angka >= 0." },
        { status: 400 }
      );
    }

    const shift = await prisma.shift.create({
      data: {
        name,
        startTime,
        endTime,
        isOvernight,
        lateToleranceMinutes: Math.max(0, Math.round(lateToleranceMinutes)),
      },
    });

    return NextResponse.json({ shift }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Nama shift sudah ada." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Gagal menambahkan shift." },
      { status: 500 }
    );
  }
}
