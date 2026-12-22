import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteUploadedFile, saveAvatarFile } from "@/lib/upload";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "OUTSOURCING") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let newAvatarUrl: string | null = null;
  try {
    const formData = await request.formData();
    const file = formData.get("avatar");

    if (!(file instanceof File) || file.size <= 0) {
      return NextResponse.json(
        { error: "File gambar avatar wajib dipilih." },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, nik: true, avatarUrl: true, isActive: true },
    });

    if (!existingUser || !existingUser.isActive) {
      return NextResponse.json(
        { error: "Akun tidak aktif atau tidak ditemukan." },
        { status: 403 }
      );
    }

    const oldAvatarUrl = existingUser.avatarUrl;
    newAvatarUrl = await saveAvatarFile(file, `avatar-${existingUser.nik}`);

    await prisma.user.update({
      where: { id: existingUser.id },
      data: { avatarUrl: newAvatarUrl },
    });

    // Hapus file avatar lama agar tidak menumpuk di storage
    if (oldAvatarUrl && oldAvatarUrl !== newAvatarUrl) {
      await deleteUploadedFile(oldAvatarUrl);
    }

    return NextResponse.json({
      success: true,
      avatarUrl: newAvatarUrl,
      message: "Avatar profil berhasil diperbarui.",
    });
  } catch (error) {
    if (newAvatarUrl) {
      await deleteUploadedFile(newAvatarUrl);
    }
    console.error("Upload avatar error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Gagal mengunggah avatar baru.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE() {
  const session = await getSession();
  if (!session || session.role !== "OUTSOURCING") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const existingUser = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, avatarUrl: true },
    });

    if (!existingUser) {
      return NextResponse.json(
        { error: "Akun tidak ditemukan." },
        { status: 404 }
      );
    }

    const oldAvatarUrl = existingUser.avatarUrl;

    await prisma.user.update({
      where: { id: existingUser.id },
      data: { avatarUrl: null },
    });

    if (oldAvatarUrl) {
      await deleteUploadedFile(oldAvatarUrl);
    }

    return NextResponse.json({
      success: true,
      avatarUrl: null,
      message: "Avatar berhasil dikembalikan ke gambar default jabatan.",
    });
  } catch (error) {
    console.error("Reset avatar error:", error);
    return NextResponse.json(
      { error: "Gagal mengembalikan avatar ke default." },
      { status: 500 }
    );
  }
}
