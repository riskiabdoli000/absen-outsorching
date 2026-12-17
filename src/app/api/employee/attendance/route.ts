import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateDistanceMeters } from "@/lib/geo";
import {
  getTodayDateOnly,
  getYesterdayDateOnly,
  isCheckInLate,
} from "@/lib/time";
import { saveBase64Image } from "@/lib/upload";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "OUTSOURCING") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const type = body.type as "CHECK_IN" | "CHECK_OUT";
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    const photoDataUrl = String(body.photoDataUrl ?? "");
    const rawNotes = body.notes ? String(body.notes).trim() : "";
    const isDinasLuar = Boolean(body.isDinasLuar);
    const requestedShiftId = body.shiftId ? Number(body.shiftId) : null;

    if (type !== "CHECK_IN" && type !== "CHECK_OUT") {
      return NextResponse.json(
        { error: "Tipe absensi tidak valid." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return NextResponse.json(
        { error: "Koordinat GPS tidak valid. Pastikan izin lokasi aktif." },
        { status: 400 }
      );
    }

    if (!photoDataUrl) {
      return NextResponse.json(
        { error: "Foto selfie wajib diambil sebelum mengirim absensi." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      include: {
        site: true,
        shift: true,
        position: true,
      },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Akun tidak aktif atau tidak ditemukan." },
        { status: 403 }
      );
    }

    if (!user.site) {
      return NextResponse.json(
        { error: "Lokasi penempatan Anda belum diatur. Hubungi Admin." },
        { status: 400 }
      );
    }

    const distanceMeters = calculateDistanceMeters(
      latitude,
      longitude,
      user.site.latitude,
      user.site.longitude
    );

    const isOutside = distanceMeters > user.site.radiusMeters;
    const allowOutside = user.position?.allowOutsideRadius ?? false;

    if (isOutside && !allowOutside) {
      return NextResponse.json(
        {
          error: `Anda berada di luar radius lokasi ${user.site.name} (${distanceMeters} m dari batas maksimal ${user.site.radiusMeters} m). Silakan mendekat ke lokasi kerja.`,
          distanceMeters,
          radiusMeters: user.site.radiusMeters,
        },
        { status: 400 }
      );
    }

    const isDinasActive = allowOutside && (isOutside || isDinasLuar);
    if (isDinasActive && !rawNotes) {
      return NextResponse.json(
        {
          error:
            "Absen dinas di luar lokasi BBPOM wajib mengisi keterangan tugas/tujuan.",
        },
        { status: 400 }
      );
    }

    const notes = rawNotes
      ? isDinasActive && !rawNotes.toLowerCase().startsWith("[dinas]")
        ? `[Dinas] ${rawNotes}`
        : rawNotes
      : null;

    const now = new Date();
    const todayDate = getTodayDateOnly(now);
    const yesterdayDate = getYesterdayDateOnly(now);

    if (type === "CHECK_IN") {
      const existing = await prisma.attendance.findUnique({
        where: {
          userId_date: {
            userId: user.id,
            date: todayDate,
          },
        },
      });

      if (existing) {
        if (
          existing.status === "IZIN" ||
          existing.status === "SAKIT" ||
          existing.status === "CUTI"
        ) {
          return NextResponse.json(
            {
              error: `Anda tercatat sedang ${existing.status} pada hari ini.`,
            },
            { status: 400 }
          );
        }
        return NextResponse.json(
          { error: "Anda sudah melakukan absen masuk hari ini." },
          { status: 400 }
        );
      }

      // Untuk Security (rolling shift), gunakan shift pilihan saat check-in jika valid
      const isSecurity = (user.position?.name ?? "")
        .toLowerCase()
        .includes("security");
      let activeShift = user.shift;

      if (isSecurity && requestedShiftId) {
        const chosenShift = await prisma.shift.findUnique({
          where: { id: requestedShiftId },
        });
        if (!chosenShift || !chosenShift.name.toLowerCase().includes("security")) {
          return NextResponse.json(
            { error: "Pilihan shift Security tidak valid." },
            { status: 400 }
          );
        }
        activeShift = chosenShift;
      }

      const photoPath = await saveBase64Image(
        photoDataUrl,
        "attendances",
        `in-${user.nik}`
      );

      const late = activeShift
        ? isCheckInLate(
            now,
            activeShift.startTime,
            activeShift.lateToleranceMinutes
          )
        : false;

      const created = await prisma.attendance.create({
        data: {
          userId: user.id,
          siteId: user.site.id,
          shiftId: activeShift?.id ?? null,
          date: todayDate,
          checkInTime: now,
          checkInLat: latitude,
          checkInLng: longitude,
          checkInDistance: distanceMeters,
          isOutsideRadius: isOutside || isDinasActive,
          checkInPhoto: photoPath,
          status: late ? "TERLAMBAT" : "HADIR",
          notes,
        },
        include: { site: true, shift: true },
      });

      return NextResponse.json({
        success: true,
        message: late
          ? "Absen masuk berhasil (tercatat Terlambat)."
          : "Absen masuk berhasil (Tepat Waktu).",
        attendance: created,
      });
    } else {
      // CHECK_OUT
      let target = await prisma.attendance.findUnique({
        where: {
          userId_date: {
            userId: user.id,
            date: todayDate,
          },
        },
      });

      if (!target || !target.checkInTime) {
        const yesterdayRecord = await prisma.attendance.findUnique({
          where: {
            userId_date: {
              userId: user.id,
              date: yesterdayDate,
            },
          },
          include: { shift: true },
        });
        if (
          yesterdayRecord &&
          yesterdayRecord.shift?.isOvernight &&
          yesterdayRecord.checkInTime &&
          !yesterdayRecord.checkOutTime
        ) {
          target = yesterdayRecord;
        }
      }

      if (!target || !target.checkInTime) {
        return NextResponse.json(
          { error: "Belum ada absen masuk aktif. Silakan absen masuk dulu." },
          { status: 400 }
        );
      }

      if (target.checkOutTime) {
        return NextResponse.json(
          { error: "Anda sudah melakukan absen pulang untuk shift ini." },
          { status: 400 }
        );
      }

      const photoPath = await saveBase64Image(
        photoDataUrl,
        "attendances",
        `out-${user.nik}`
      );

      const mergedNotes = notes
        ? target.notes
          ? `${target.notes} | Pulang: ${notes}`
          : `Pulang: ${notes}`
        : target.notes;

      const updated = await prisma.attendance.update({
        where: { id: target.id },
        data: {
          checkOutTime: now,
          checkOutLat: latitude,
          checkOutLng: longitude,
          checkOutDistance: distanceMeters,
          isOutsideRadius: target.isOutsideRadius || isOutside || isDinasActive,
          checkOutPhoto: photoPath,
          notes: mergedNotes,
        },
        include: { site: true, shift: true },
      });

      return NextResponse.json({
        success: true,
        message: "Absen pulang berhasil dicatat. Terima kasih atas kerja Anda hari ini!",
        attendance: updated,
      });
    }
  } catch (error) {
    console.error("Attendance error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Gagal memproses absensi. Coba lagi.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
