import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";
import { isValidTimeHHMM } from "@/lib/time";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const shiftId = Number(id);
  if (!Number.isInteger(shiftId) || shiftId <= 0) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const data: Prisma.ShiftUpdateInput = {};

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!name) {
        return NextResponse.json(
          { error: "Nama shift tidak boleh kosong." },
          { status: 400 }
        );
      }
      data.name = name;
    }

    if (body.startTime !== undefined) {
      const startTime = String(body.startTime).trim();
      if (!isValidTimeHHMM(startTime)) {
        return NextResponse.json(
          { error: "Format jam masuk harus HH:mm (contoh 07:30)." },
          { status: 400 }
        );
      }
      data.startTime = startTime;
    }

    if (body.endTime !== undefined) {
      const endTime = String(body.endTime).trim();
      if (!isValidTimeHHMM(endTime)) {
        return NextResponse.json(
          { error: "Format jam pulang harus HH:mm (contoh 17:00)." },
          { status: 400 }
        );
      }
      data.endTime = endTime;
    }

    if (body.isOvernight !== undefined) {
      data.isOvernight = Boolean(body.isOvernight);
    }

    if (body.lateToleranceMinutes !== undefined) {
      const tol = Number(body.lateToleranceMinutes);
      if (!Number.isFinite(tol) || tol < 0) {
        return NextResponse.json(
          { error: "Toleransi keterlambatan harus berupa angka >= 0." },
          { status: 400 }
        );
      }
      data.lateToleranceMinutes = Math.max(0, Math.round(tol));
    }

    const shift = await prisma.shift.update({
      where: { id: shiftId },
      data,
    });
    return NextResponse.json({ shift });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return NextResponse.json(
          { error: "Nama shift sudah digunakan." },
          { status: 400 }
        );
      }
      if (error.code === "P2025") {
        return NextResponse.json(
          { error: "Data shift tidak ditemukan." },
          { status: 404 }
        );
      }
    }
    return NextResponse.json(
      { error: "Gagal memperbarui shift." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const shiftId = Number(id);
  if (!Number.isInteger(shiftId)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    await prisma.shift.delete({ where: { id: shiftId } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghapus shift." },
      { status: 500 }
    );
  }
}
