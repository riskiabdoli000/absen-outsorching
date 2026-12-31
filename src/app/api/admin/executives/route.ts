import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Gender, Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";

const EXECUTIVE_SELECT = {
  id: true,
  nik: true,
  name: true,
  gender: true,
  email: true,
  phone: true,
  companyName: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() ?? "";
  const status = searchParams.get("status"); // active | inactive | all

  const where: Prisma.UserWhereInput = {
    role: "EKSEKUTIF",
  };

  if (status === "active") {
    where.isActive = true;
  } else if (status === "inactive") {
    where.isActive = false;
  }

  if (search) {
    where.OR = [
      { name: { contains: search } },
      { nik: { contains: search } },
      { email: { contains: search } },
      { companyName: { contains: search } },
    ];
  }

  const [executives, totalAll, totalActive] = await Promise.all([
    prisma.user.findMany({
      where,
      select: EXECUTIVE_SELECT,
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    }),
    prisma.user.count({ where: { role: "EKSEKUTIF" } }),
    prisma.user.count({ where: { role: "EKSEKUTIF", isActive: true } }),
  ]);

  return NextResponse.json({
    executives,
    summary: {
      total: totalAll,
      active: totalActive,
      inactive: Math.max(0, totalAll - totalActive),
    },
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const nik = String(body.nik ?? "").trim();
    const name = String(body.name ?? "").trim();
    const rawGender = body.gender ? String(body.gender) : null;
    if (
      rawGender !== null &&
      rawGender !== "LAKI_LAKI" &&
      rawGender !== "PEREMPUAN"
    ) {
      return NextResponse.json(
        { error: "Jenis kelamin tidak valid." },
        { status: 400 }
      );
    }
    const gender = rawGender as Gender | null;
    const emailRaw = body.email ? String(body.email).trim() : "";
    const email = emailRaw ? emailRaw.toLowerCase() : null;
    const phoneRaw = body.phone ? String(body.phone).trim() : "";
    const phone = phoneRaw || null;
    const companyRaw = body.companyName
      ? String(body.companyName).trim()
      : "";
    const companyName = companyRaw || "BBPOM di Palembang";
    const rawPassword = String(body.password ?? "bbpom123");
    const isActive = body.isActive !== undefined ? Boolean(body.isActive) : true;

    if (!nik || !name) {
      return NextResponse.json(
        { error: "NIP/Username dan Nama Lengkap wajib diisi." },
        { status: 400 }
      );
    }

    if (rawPassword.length < 6) {
      return NextResponse.json(
        { error: "Kata sandi minimal 6 karakter." },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);

    const created = await prisma.user.create({
      data: {
        nik,
        name,
        gender,
        email,
        phone,
        companyName,
        passwordHash,
        role: "EKSEKUTIF",
        isActive,
      },
      select: EXECUTIVE_SELECT,
    });

    return NextResponse.json({ executive: created }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "NIP/Username atau Email sudah terdaftar pada akun lain." },
        { status: 400 }
      );
    }
    console.error("Create executive error:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan akun eksekutif." },
      { status: 500 }
    );
  }
}
