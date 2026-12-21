import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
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
  if (!Number.isInteger(posId) || posId <= 0) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    const body = await request.json();
    let trimmedName: string | undefined;
    if (body.name !== undefined) {
      trimmedName = String(body.name).trim();
      if (!trimmedName) {
        return NextResponse.json(
          { error: "Nama jabatan tidak boleh kosong." },
          { status: 400 }
        );
      }
    }

    const position = await prisma.position.update({
      where: { id: posId },
      data: {
        name: trimmedName,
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
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return NextResponse.json(
          { error: "Nama jabatan sudah digunakan." },
          { status: 400 }
        );
      }
      if (error.code === "P2025") {
        return NextResponse.json(
          { error: "Data jabatan tidak ditemukan." },
          { status: 404 }
        );
      }
    }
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
