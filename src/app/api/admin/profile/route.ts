import { NextRequest, NextResponse } from "next/server";
import { Gender, Prisma } from "@prisma/client";
import { requireAdminOrEksekutif } from "@/lib/admin-guard";
import {
  SESSION_COOKIE_NAME,
  shouldUseSecureCookie,
  signSessionToken,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireAdminOrEksekutif();
  if (auth.errorResponse) return auth.errorResponse;

  const user = await prisma.user.findUnique({
    where: { id: auth.session.userId },
    select: {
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
    },
  });

  if (!user) {
    return NextResponse.json(
      { error: "Akun tidak ditemukan." },
      { status: 404 }
    );
  }

  return NextResponse.json({ user });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminOrEksekutif();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const nik = String(body.nik ?? "").trim();
    const emailRaw = body.email !== undefined ? String(body.email).trim() : "";
    const email = emailRaw ? emailRaw.toLowerCase() : null;
    const phoneRaw = body.phone !== undefined ? String(body.phone).trim() : "";
    const phone = phoneRaw || null;
    const companyRaw =
      body.companyName !== undefined ? String(body.companyName).trim() : "";
    const companyName = companyRaw || null;
    const gender: Gender | null =
      body.gender === "LAKI_LAKI" || body.gender === "PEREMPUAN"
        ? body.gender
        : null;

    if (!name || !nik) {
      return NextResponse.json(
        { error: "Nama lengkap dan NIK/Username wajib diisi." },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: auth.session.userId },
      data: {
        name,
        nik,
        email,
        phone,
        companyName,
        gender,
      },
      select: {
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
      },
    });

    const token = await signSessionToken({
      userId: updated.id,
      nik: updated.nik,
      name: updated.name,
      role: updated.role,
    });

    const response = NextResponse.json({
      user: updated,
      message: "Data diri berhasil diperbarui.",
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
      secure: shouldUseSecureCookie(request),
    });

    return response;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "NIK atau Email sudah digunakan oleh akun lain." },
        { status: 400 }
      );
    }
    console.error("Update admin profile error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui data diri admin." },
      { status: 500 }
    );
  }
}