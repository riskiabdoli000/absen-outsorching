import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";
import { deleteUploadedFile } from "@/lib/upload";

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
    const body = await request.json();
    const data: Prisma.UserUpdateInput = {};

    if (body.nik !== undefined) {
      const trimmedNik = String(body.nik).trim();
      if (!trimmedNik) {
        return NextResponse.json(
          { error: "NIK tidak boleh kosong." },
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
      data.gender = g;
    }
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
      if (body.positionId) {
        const pid = Number(body.positionId);
        if (!Number.isInteger(pid) || pid <= 0) {
          return NextResponse.json(
            { error: "Jabatan tidak valid." },
            { status: 400 }
          );
        }
        data.position = { connect: { id: pid } };
      } else {
        data.position = { disconnect: true };
      }
    }
    if (body.siteId !== undefined) {
      if (body.siteId) {
        const sid = Number(body.siteId);
        if (!Number.isInteger(sid) || sid <= 0) {
          return NextResponse.json(
            { error: "Lokasi penempatan tidak valid." },
            { status: 400 }
          );
        }
        data.site = { connect: { id: sid } };
      } else {
        data.site = { disconnect: true };
      }
    }
    if (body.shiftId !== undefined) {
      if (body.shiftId) {
        const shId = Number(body.shiftId);
        if (!Number.isInteger(shId) || shId <= 0) {
          return NextResponse.json(
            { error: "Shift kerja tidak valid." },
            { status: 400 }
          );
        }
        data.shift = { connect: { id: shId } };
      } else {
        data.shift = { disconnect: true };
      }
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
    if (body.resetDevice === true) {
      data.boundDeviceId = null;
      data.boundDeviceFingerprint = null;
      data.boundDeviceName = null;
      data.deviceBoundAt = null;
      data.pwaInstalledAt = null;
      data.pwaPlatform = null;
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data,
      select: {
        id: true,
        nik: true,
        name: true,
        gender: true,
        avatarUrl: true,
        email: true,
        phone: true,
        companyName: true,
        boundDeviceId: true,
        boundDeviceName: true,
        deviceBoundAt: true,
        pwaInstalledAt: true,
        pwaPlatform: true,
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
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return NextResponse.json(
          { error: "NIK atau Email sudah digunakan oleh akun lain." },
          { status: 400 }
        );
      }
      if (error.code === "P2025") {
        return NextResponse.json(
          { error: "Data karyawan atau relasi tidak ditemukan." },
          { status: 404 }
        );
      }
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
    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: { avatarUrl: true },
    });
    await prisma.user.delete({ where: { id: userId } });
    if (existing?.avatarUrl) {
      await deleteUploadedFile(existing.avatarUrl);
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete user error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus karyawan." },
      { status: 500 }
    );
  }
}
