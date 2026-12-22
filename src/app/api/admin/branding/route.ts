import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { getBrandingSettings } from "@/lib/branding";
import { prisma } from "@/lib/prisma";
import { deleteUploadedFile, saveBrandingFile } from "@/lib/upload";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const branding = await getBrandingSettings();
  return NextResponse.json({ branding });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  let newBannerUrl: string | null = null;
  try {
    const formData = await request.formData();
    const file = formData.get("banner");

    if (!(file instanceof File) || file.size <= 0) {
      return NextResponse.json(
        { error: "File gambar gedung wajib dipilih." },
        { status: 400 }
      );
    }

    const existing = await prisma.appBrandingSetting.findUnique({
      where: { id: 1 },
      select: { authBannerUrl: true },
    });
    const oldBannerUrl = existing?.authBannerUrl ?? null;

    newBannerUrl = await saveBrandingFile(file, "auth-banner");

    await prisma.appBrandingSetting.upsert({
      where: { id: 1 },
      update: { authBannerUrl: newBannerUrl },
      create: { id: 1, authBannerUrl: newBannerUrl },
    });

    if (oldBannerUrl && oldBannerUrl !== newBannerUrl) {
      await deleteUploadedFile(oldBannerUrl);
    }

    revalidatePath("/");
    revalidatePath("/login");

    const branding = await getBrandingSettings();
    return NextResponse.json({
      success: true,
      branding,
      message: "Gambar gedung halaman Welcome & Login berhasil diperbarui.",
    });
  } catch (error) {
    if (newBannerUrl) {
      await deleteUploadedFile(newBannerUrl);
    }
    console.error("Update branding error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Gagal memperbarui gambar halaman Welcome & Login.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const existing = await prisma.appBrandingSetting.findUnique({
      where: { id: 1 },
      select: { authBannerUrl: true },
    });
    const oldBannerUrl = existing?.authBannerUrl ?? null;

    await prisma.appBrandingSetting.upsert({
      where: { id: 1 },
      update: { authBannerUrl: null },
      create: { id: 1, authBannerUrl: null },
    });

    if (oldBannerUrl) {
      await deleteUploadedFile(oldBannerUrl);
    }

    revalidatePath("/");
    revalidatePath("/login");

    const branding = await getBrandingSettings();
    return NextResponse.json({
      success: true,
      branding,
      message: "Gambar gedung berhasil dikembalikan ke gambar bawaan.",
    });
  } catch (error) {
    console.error("Reset branding error:", error);
    return NextResponse.json(
      { error: "Gagal mengembalikan gambar ke default." },
      { status: 500 }
    );
  }
}
