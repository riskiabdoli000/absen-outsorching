import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const sites = await prisma.site.findMany({
    include: {
      _count: { select: { users: true } },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({ sites });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const clientName = String(body.clientName ?? "").trim();
    const address = String(body.address ?? "").trim();
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    const radiusMeters = Number(body.radiusMeters ?? 150);

    if (
      !name ||
      !clientName ||
      !address ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      return NextResponse.json(
        { error: "Nama site, klien, alamat, dan koordinat wajib diisi." },
        { status: 400 }
      );
    }

    const site = await prisma.site.create({
      data: {
        name,
        clientName,
        address,
        latitude,
        longitude,
        radiusMeters: Math.max(10, Math.round(radiusMeters)),
        isActive: true,
      },
    });

    return NextResponse.json({ site }, { status: 201 });
  } catch (error) {
    console.error("Create site error:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan lokasi penempatan." },
      { status: 500 }
    );
  }
}
