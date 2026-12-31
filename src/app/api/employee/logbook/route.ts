import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayDateOnly, getYesterdayDateOnly } from "@/lib/time";
import { deleteUploadedFile, saveLogbookPhotoFile } from "@/lib/upload";

const MAX_PHOTOS = 3;

async function findActiveCheckInAttendance(userId: number, attendanceId?: number) {
  if (attendanceId && Number.isInteger(attendanceId) && attendanceId > 0) {
    return prisma.attendance.findFirst({
      where: {
        id: attendanceId,
        userId,
        checkInTime: { not: null },
        status: { in: ["HADIR", "TERLAMBAT"] },
      },
      include: {
        logbook: {
          include: {
            photos: { orderBy: { sortOrder: "asc" } },
          },
        },
      },
    });
  }

  const now = new Date();
  const todayDate = getTodayDateOnly(now);
  const yesterdayDate = getYesterdayDateOnly(now);

  const todayAtt = await prisma.attendance.findUnique({
    where: { userId_date: { userId, date: todayDate } },
    include: {
      logbook: {
        include: { photos: { orderBy: { sortOrder: "asc" } } },
      },
    },
  });

  if (
    todayAtt &&
    todayAtt.checkInTime &&
    (todayAtt.status === "HADIR" || todayAtt.status === "TERLAMBAT")
  ) {
    return todayAtt;
  }

  const yesterdayAtt = await prisma.attendance.findUnique({
    where: { userId_date: { userId, date: yesterdayDate } },
    include: {
      shift: { select: { isOvernight: true } },
      logbook: {
        include: { photos: { orderBy: { sortOrder: "asc" } } },
      },
    },
  });

  if (
    yesterdayAtt &&
    yesterdayAtt.shift?.isOvernight &&
    yesterdayAtt.checkInTime &&
    !yesterdayAtt.checkOutTime &&
    (yesterdayAtt.status === "HADIR" || yesterdayAtt.status === "TERLAMBAT")
  ) {
    return yesterdayAtt;
  }

  return null;
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "OUTSOURCING") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const savedNewUrls: string[] = [];

  try {
    const formData = await request.formData();
    const workActivity = String(formData.get("workActivity") ?? "").trim();
    const rawAttId = formData.get("attendanceId");
    const attendanceId = rawAttId ? Number(rawAttId) : undefined;

    if (workActivity.length < 10) {
      return NextResponse.json(
        {
          error:
            "Uraian pekerjaan hari ini wajib diisi dengan jelas minimal 10 karakter.",
        },
        { status: 400 }
      );
    }

    const targetAtt = await findActiveCheckInAttendance(
      session.userId,
      attendanceId
    );
    if (!targetAtt) {
      return NextResponse.json(
        {
          error:
            "Absen masuk aktif tidak ditemukan. Silakan lakukan Absen Masuk terlebih dahulu.",
        },
        { status: 400 }
      );
    }

    const existingPhotos = targetAtt.logbook?.photos ?? [];
    let keepPhotoIds: number[] = [];
    const rawKeep = formData.get("keepPhotoIds");
    if (rawKeep) {
      try {
        const parsed = JSON.parse(String(rawKeep));
        if (Array.isArray(parsed)) {
          keepPhotoIds = parsed
            .map((v) => Number(v))
            .filter((n) => Number.isInteger(n) && n > 0);
        }
      } catch {
        // Abaikan jika JSON tidak valid
      }
    } else if (existingPhotos.length > 0 && formData.getAll("photos").length === 0) {
      keepPhotoIds = existingPhotos.map((p) => p.id);
    }

    const validKeptPhotos = existingPhotos.filter((p) =>
      keepPhotoIds.includes(p.id)
    );
    const removedPhotos = existingPhotos.filter(
      (p) => !keepPhotoIds.includes(p.id)
    );

    const newFiles = formData
      .getAll("photos")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);

    if (validKeptPhotos.length + newFiles.length > MAX_PHOTOS) {
      return NextResponse.json(
        {
          error: `Lampiran foto logbook maksimal ${MAX_PHOTOS} foto.`,
        },
        { status: 400 }
      );
    }

    let originalSizes: number[] = [];
    const rawOriginalSizes = formData.get("originalSizes");
    if (rawOriginalSizes) {
      try {
        const parsed = JSON.parse(String(rawOriginalSizes));
        if (Array.isArray(parsed)) {
          originalSizes = parsed.map((n) =>
            Number.isFinite(Number(n)) && Number(n) > 0 ? Math.round(Number(n)) : 0
          );
        }
      } catch {
        // Abaikan
      }
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { nik: true },
    });
    const prefix = `log-${user?.nik || session.userId}`;

    const uploadedMeta: Array<{
      fileUrl: string;
      originalSizeBytes: number;
      compressedSizeBytes: number;
    }> = [];

    for (let i = 0; i < newFiles.length; i++) {
      const f = newFiles[i];
      const saved = await saveLogbookPhotoFile(f, prefix);
      savedNewUrls.push(saved.fileUrl);
      uploadedMeta.push({
        fileUrl: saved.fileUrl,
        originalSizeBytes: originalSizes[i] || saved.sizeBytes,
        compressedSizeBytes: saved.sizeBytes,
      });
    }

    const logbook = await prisma.$transaction(async (tx) => {
      const upserted = await tx.attendanceLogbook.upsert({
        where: { attendanceId: targetAtt.id },
        update: { workActivity },
        create: {
          attendanceId: targetAtt.id,
          userId: session.userId,
          workActivity,
        },
      });

      if (removedPhotos.length > 0) {
        await tx.attendanceLogbookPhoto.deleteMany({
          where: {
            logbookId: upserted.id,
            id: { in: removedPhotos.map((p) => p.id) },
          },
        });
      }

      for (let idx = 0; idx < validKeptPhotos.length; idx++) {
        await tx.attendanceLogbookPhoto.update({
          where: { id: validKeptPhotos[idx].id },
          data: { sortOrder: idx },
        });
      }

      for (let idx = 0; idx < uploadedMeta.length; idx++) {
        const meta = uploadedMeta[idx];
        await tx.attendanceLogbookPhoto.create({
          data: {
            logbookId: upserted.id,
            fileUrl: meta.fileUrl,
            originalSizeBytes: meta.originalSizeBytes,
            compressedSizeBytes: meta.compressedSizeBytes,
            sortOrder: validKeptPhotos.length + idx,
          },
        });
      }

      return tx.attendanceLogbook.findUnique({
        where: { id: upserted.id },
        include: {
          photos: { orderBy: { sortOrder: "asc" } },
        },
      });
    });

    // Hapus file lama yang dibuang setelah transaksi sukses
    for (const oldPhoto of removedPhotos) {
      await deleteUploadedFile(oldPhoto.fileUrl);
    }

    return NextResponse.json({
      success: true,
      message:
        "Logbook pekerjaan hari ini berhasil disimpan! Sekarang Anda dapat melakukan Absen Pulang saat jam kerja berakhir.",
      logbook,
    });
  } catch (error) {
    for (const newUrl of savedNewUrls) {
      await deleteUploadedFile(newUrl);
    }
    console.error("Save employee logbook error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal menyimpan logbook pekerjaan.",
      },
      { status: 500 }
    );
  }
}
