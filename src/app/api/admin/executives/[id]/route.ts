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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });
    if (!existing || existing.role !== "EKSEKUTIF") {
      return NextResponse.json(
        { error: "Akun eksekutif tidak ditemukan." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const data: Prisma.UserUpdateInput = {};

    if (body.nik !== undefined) {
      const trimmedNik = String(body.nik).trim();
      if (!trimmedNik) {
        return NextResponse.json(
          { error: "NIP/Username tidak boleh kosong." },
          { status: 400 }
        );
      }
      data.nik = trimmedNik;
    }

    if (body.name !== undefined) {
      const trimmedName = String(body.name).trim();
      if (!trimmedName) {
        return NextResponse.json(
          { error: "Nama lengkap tidak boleh kosong." },
          { status: 400 }
        );
      }
      data.name = trimmedName;
    }

    if (body.gender !== undefined) {
      const g = body.gender ? String(body.gender) : null;
      if (g !== null && g !== "LAKI_LAKI" && g !== "PEREMPUAN") {
        return NextResponse.json(
          { error: "Jenis kelamin tidak valid." },
          { status: 400 }
        );
      }
      data.gender = g as Gender | null;
    }

    if (body.email !== undefined) {
      const emailRaw = body.email ? String(body.email).trim() : "";
      data.email = emailRaw ? emailRaw.toLowerCase() : null;
    }

    if (body.phone !== undefined) {
      const phoneRaw = body.phone ? String(body.phone).trim() : "";
      data.phone = phoneRaw || null;
    }

    if (body.companyName !== undefined) {
      const companyRaw = body.companyName
        ? String(body.companyName).trim()
        : "";
      data.companyName = companyRaw || "BBPOM di Palembang";
    }

    if (body.isActive !== undefined) {
      data.isActive = Boolean(body.isActive);
    }

    if (body.resetPassword !== undefined && body.resetPassword !== "") {
      const resetPw = String(body.resetPassword);
      if (resetPw.length < 6) {
        return NextResponse.json(
          { error: "Kata sandi baru minimal 6 karakter." },
          { status: 400 }
        );
      }
      data.passwordHash = await bcrypt.hash(resetPw, 10);
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data,
      select: EXECUTIVE_SELECT,
    });

    return NextResponse.json({ executive: updated });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return NextResponse.json(
          { error: "NIP/Username atau Email sudah digunakan oleh akun lain." },
          { status: 400 }
        );
      }
    }
    console.error("Update executive error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui akun eksekutif." },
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
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });
    if (!existing || existing.role !== "EKSEKUTIF") {
      return NextResponse.json(
        { error: "Akun eksekutif tidak ditemukan." },
        { status: 404 }
      );
    }

    await prisma.user.delete({ where: { id: userId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete executive error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus akun eksekutif." },
      { status: 500 }
    );
  }
}
