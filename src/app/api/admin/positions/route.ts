import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireAdmin, requireAdminOrEksekutif } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";
import { serializeWfhDays } from "@/lib/wfh";

export async function GET() {
  const auth = await requireAdminOrEksekutif();
  if (auth.errorResponse) return auth.errorResponse;

  const positions = await prisma.position.findMany({
    include: {
      _count: { select: { users: true } },
      workSchedules: {
        orderBy: { dayOfWeek: "asc" },
      },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({ positions });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const description = body.description ? String(body.description).trim() : null;
    const allowOutsideRadius = Boolean(body.allowOutsideRadius);
    const wfhDays = serializeWfhDays(body.wfhDays);
    const offDays = serializeWfhDays(body.offDays);

    if (!name) {
      return NextResponse.json(
        { error: "Nama jabatan wajib diisi." },
        { status: 400 }
      );
    }

    const position = await prisma.position.create({
      data: { name, description, allowOutsideRadius, wfhDays, offDays },
    });

    return NextResponse.json({ position }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Nama jabatan sudah ada." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Gagal menambahkan jabatan." },
      { status: 500 }
    );
  }
}
