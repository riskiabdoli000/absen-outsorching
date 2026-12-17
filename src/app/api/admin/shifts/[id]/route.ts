import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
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
    const body = await request.json();
    const shift = await prisma.shift.update({
      where: { id: shiftId },
      data: {
        name: body.name !== undefined ? String(body.name).trim() : undefined,
        startTime:
          body.startTime !== undefined
            ? String(body.startTime).trim()
            : undefined,
        endTime:
          body.endTime !== undefined ? String(body.endTime).trim() : undefined,
        isOvernight:
          body.isOvernight !== undefined
            ? Boolean(body.isOvernight)
            : undefined,
        lateToleranceMinutes:
          body.lateToleranceMinutes !== undefined
            ? Math.max(0, Math.round(Number(body.lateToleranceMinutes)))
            : undefined,
      },
    });
    return NextResponse.json({ shift });
  } catch {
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
