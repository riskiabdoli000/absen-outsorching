import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";
import { serializeWfhDays } from "@/lib/wfh";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const posId = Number(id);
  if (!Number.isInteger(posId)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const position = await prisma.position.update({
      where: { id: posId },
      data: {
        name: body.name !== undefined ? String(body.name).trim() : undefined,
        description:
          body.description !== undefined
            ? body.description
              ? String(body.description).trim()
              : null
            : undefined,
        allowOutsideRadius:
          body.allowOutsideRadius !== undefined
            ? Boolean(body.allowOutsideRadius)
            : undefined,
        wfhDays:
          body.wfhDays !== undefined
            ? serializeWfhDays(body.wfhDays)
            : undefined,
        offDays:
          body.offDays !== undefined
            ? serializeWfhDays(body.offDays)
            : undefined,
      },
    });
    return NextResponse.json({ position });
  } catch {
    return NextResponse.json(
      { error: "Gagal memperbarui jabatan." },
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
  const posId = Number(id);
  if (!Number.isInteger(posId)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    await prisma.position.delete({ where: { id: posId } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghapus jabatan." },
      { status: 500 }
    );
  }
}
