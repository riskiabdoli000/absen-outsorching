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
  const siteId = Number(id);
  if (!Number.isInteger(siteId)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const site = await prisma.site.update({
      where: { id: siteId },
      data: {
        name: body.name !== undefined ? String(body.name).trim() : undefined,
        clientName:
          body.clientName !== undefined
            ? String(body.clientName).trim()
            : undefined,
        address:
          body.address !== undefined ? String(body.address).trim() : undefined,
        latitude:
          body.latitude !== undefined ? Number(body.latitude) : undefined,
        longitude:
          body.longitude !== undefined ? Number(body.longitude) : undefined,
        radiusMeters:
          body.radiusMeters !== undefined
            ? Math.max(10, Math.round(Number(body.radiusMeters)))
            : undefined,
        isActive:
          body.isActive !== undefined ? Boolean(body.isActive) : undefined,
      },
    });

    return NextResponse.json({ site });
  } catch {
    return NextResponse.json(
      { error: "Gagal memperbarui lokasi penempatan." },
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
  const siteId = Number(id);
  if (!Number.isInteger(siteId)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    await prisma.site.delete({ where: { id: siteId } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghapus lokasi penempatan." },
      { status: 500 }
    );
  }
}
