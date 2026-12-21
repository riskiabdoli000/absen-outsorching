import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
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
  if (!Number.isInteger(siteId) || siteId <= 0) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const data: Prisma.SiteUpdateInput = {};

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!name) {
        return NextResponse.json(
          { error: "Nama site tidak boleh kosong." },
          { status: 400 }
        );
      }
      data.name = name;
    }

    if (body.clientName !== undefined) {
      const clientName = String(body.clientName).trim();
      if (!clientName) {
        return NextResponse.json(
          { error: "Nama klien/instansi tidak boleh kosong." },
          { status: 400 }
        );
      }
      data.clientName = clientName;
    }

    if (body.address !== undefined) {
      const address = String(body.address).trim();
      if (!address) {
        return NextResponse.json(
          { error: "Alamat tidak boleh kosong." },
          { status: 400 }
        );
      }
      data.address = address;
    }

    if (body.latitude !== undefined) {
      const lat = Number(body.latitude);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
        return NextResponse.json(
          { error: "Latitude tidak valid (-90 sampai 90)." },
          { status: 400 }
        );
      }
      data.latitude = lat;
    }

    if (body.longitude !== undefined) {
      const lng = Number(body.longitude);
      if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
        return NextResponse.json(
          { error: "Longitude tidak valid (-180 sampai 180)." },
          { status: 400 }
        );
      }
      data.longitude = lng;
    }

    if (body.radiusMeters !== undefined) {
      const rad = Number(body.radiusMeters);
      if (!Number.isFinite(rad) || rad < 10) {
        return NextResponse.json(
          { error: "Radius geofence minimal 10 meter." },
          { status: 400 }
        );
      }
      data.radiusMeters = Math.max(10, Math.round(rad));
    }

    if (body.isActive !== undefined) {
      data.isActive = Boolean(body.isActive);
    }

    const site = await prisma.site.update({
      where: { id: siteId },
      data,
    });

    return NextResponse.json({ site });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        { error: "Lokasi penempatan tidak ditemukan." },
        { status: 404 }
      );
    }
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
    const existing = await prisma.site.findUnique({
      where: { id: siteId },
      include: {
        _count: {
          select: { users: true, attendances: true },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Lokasi penempatan tidak ditemukan." },
        { status: 404 }
      );
    }

    if (existing._count.attendances > 0 || existing._count.users > 0) {
      return NextResponse.json(
        {
          error:
            "Lokasi penempatan tidak dapat dihapus karena masih memiliki data karyawan atau riwayat absensi. Silakan nonaktifkan status lokasi saja.",
        },
        { status: 400 }
      );
    }

    await prisma.site.delete({ where: { id: siteId } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghapus lokasi penempatan." },
      { status: 500 }
    );
  }
}
