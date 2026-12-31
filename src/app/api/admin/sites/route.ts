import { NextResponse } from "next/server";
import { requireAdmin, requireAdminOrEksekutif } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireAdminOrEksekutif();
  if (auth.errorResponse) return auth.errorResponse;

  const rawSites = await prisma.site.findMany({
    include: {
      _count: { select: { users: true, attendances: true } },
      users: {
        where: { isActive: true, role: "OUTSOURCING" },
        select: {
          id: true,
          gender: true,
          position: {
            select: {
              id: true,
              name: true,
              allowOutsideRadius: true,
            },
          },
        },
      },
    },
    orderBy: { name: "asc" },
  });

  const sites = rawSites.map((s) => {
    const posMap = new Map<
      string,
      {
        name: string;
        count: number;
        allowOutsideRadius: boolean;
        sampleGender: "LAKI_LAKI" | "PEREMPUAN" | null;
      }
    >();

    for (const u of s.users) {
      const posName = u.position?.name ?? "Lainnya";
      const allowOutside = Boolean(u.position?.allowOutsideRadius);
      const existing = posMap.get(posName);
      if (existing) {
        existing.count += 1;
      } else {
        posMap.set(posName, {
          name: posName,
          count: 1,
          allowOutsideRadius: allowOutside,
          sampleGender: u.gender,
        });
      }
    }

    return {
      id: s.id,
      name: s.name,
      clientName: s.clientName,
      address: s.address,
      latitude: s.latitude,
      longitude: s.longitude,
      radiusMeters: s.radiusMeters,
      isActive: s.isActive,
      _count: {
        users: s.users.length,
        totalUsers: s._count.users,
        attendances: s._count.attendances,
      },
      positionSummary: Array.from(posMap.values()).sort(
        (a, b) => b.count - a.count
      ),
    };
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
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180 ||
      !Number.isFinite(radiusMeters) ||
      radiusMeters < 10
    ) {
      return NextResponse.json(
        {
          error:
            "Nama site, klien, alamat, koordinat GPS valid (-90..90, -180..180), dan radius (>= 10 m) wajib diisi.",
        },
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
