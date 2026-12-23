import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "OUTSOURCING") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const isStandalone = Boolean(body.isStandalone);
    const platform = body.platform
      ? String(body.platform).slice(0, 50)
      : "standalone";

    const existing = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { pwaInstalledAt: true, pwaPlatform: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "User tidak ditemukan." },
        { status: 404 }
      );
    }

    if (!isStandalone) {
      if (existing.pwaInstalledAt !== null || existing.pwaPlatform !== null) {
        await prisma.user.update({
          where: { id: session.userId },
          data: {
            pwaInstalledAt: null,
            pwaPlatform: null,
          },
        });
      }
      return NextResponse.json({ recorded: false });
    }

    if (!existing.pwaInstalledAt || existing.pwaPlatform !== platform) {
      await prisma.user.update({
        where: { id: session.userId },
        data: {
          pwaInstalledAt: existing.pwaInstalledAt ?? new Date(),
          pwaPlatform: platform,
        },
      });
    }

    return NextResponse.json({ recorded: true });
  } catch (error) {
    console.error("PWA status error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan status instalasi PWA." },
      { status: 500 }
    );
  }
}
