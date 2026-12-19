import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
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
  const userId = Number(id);
  if (!Number.isInteger(userId)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const data: Prisma.UserUpdateInput = {};

    if (body.nik !== undefined) data.nik = String(body.nik).trim();
    if (body.name !== undefined) data.name = String(body.name).trim();
    if (body.gender !== undefined) data.gender = body.gender || null;
    if (body.email !== undefined) {
      data.email = body.email ? String(body.email).trim().toLowerCase() : null;
    }
    if (body.phone !== undefined) {
      data.phone = body.phone ? String(body.phone).trim() : null;
    }
    if (body.companyName !== undefined) {
      data.companyName = body.companyName
        ? String(body.companyName).trim()
        : null;
    }
    if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);

    if (body.positionId !== undefined) {
      data.position = body.positionId
        ? { connect: { id: Number(body.positionId) } }
        : { disconnect: true };
    }
    if (body.siteId !== undefined) {
      data.site = body.siteId
        ? { connect: { id: Number(body.siteId) } }
        : { disconnect: true };
    }
    if (body.shiftId !== undefined) {
      data.shift = body.shiftId
        ? { connect: { id: Number(body.shiftId) } }
        : { disconnect: true };
    }
    if (body.resetPassword) {
      data.passwordHash = await bcrypt.hash(String(body.resetPassword), 10);
    }
    if (body.resetDevice === true) {
      data.boundDeviceId = null;
      data.boundDeviceFingerprint = null;
      data.boundDeviceName = null;
      data.deviceBoundAt = null;
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data,
      select: {
        id: true,
        nik: true,
        name: true,
        gender: true,
        email: true,
        phone: true,
        companyName: true,
        boundDeviceId: true,
        boundDeviceName: true,
        deviceBoundAt: true,
        isActive: true,
        positionId: true,
        siteId: true,
        shiftId: true,
        position: { select: { id: true, name: true } },
        site: { select: { id: true, name: true } },
        shift: { select: { id: true, name: true } },
      },
    });

    const { boundDeviceId, ...safeUpdated } = updated;

    return NextResponse.json({
      user: { ...safeUpdated, hasBoundDevice: Boolean(boundDeviceId) },
    });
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
    console.error("Update user error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui data karyawan." },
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
  if (!Number.isInteger(userId)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    await prisma.user.delete({ where: { id: userId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete user error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus karyawan." },
      { status: 500 }
    );
  }
}
