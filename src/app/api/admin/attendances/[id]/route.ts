import { NextResponse } from "next/server";
import { AttendanceStatus } from "@prisma/client";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const attId = Number(id);
  if (!Number.isInteger(attId)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const updated = await prisma.attendance.update({
      where: { id: attId },
      data: {
        status: body.status ? (body.status as AttendanceStatus) : undefined,
        notes: body.notes !== undefined ? String(body.notes) : undefined,
        checkInTime:
          body.checkInTime !== undefined
            ? body.checkInTime
              ? new Date(body.checkInTime)
              : null
            : undefined,
        checkOutTime:
          body.checkOutTime !== undefined
            ? body.checkOutTime
              ? new Date(body.checkOutTime)
              : null
            : undefined,
        isManualCorrection: true,
      },
    });

    return NextResponse.json({ attendance: updated });
  } catch {
    return NextResponse.json(
      { error: "Gagal mengoreksi data absensi." },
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
  const attId = Number(id);
  if (!Number.isInteger(attId)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    await prisma.attendance.delete({ where: { id: attId } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghapus data absensi." },
      { status: 500 }
    );
  }
}
