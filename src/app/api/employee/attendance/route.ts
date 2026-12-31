import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateDistanceMeters } from "@/lib/geo";
import {
  getTodayDateOnly,
  getYesterdayDateOnly,
  isCheckInLate,
} from "@/lib/time";
import { deleteUploadedFile, saveBase64Image } from "@/lib/upload";
import { isWfhScheduledToday } from "@/lib/wfh";
import { getPositionHolidayToday } from "@/lib/holidays";
import { getResolvedHolidayMapForDates } from "@/lib/holiday-sync";
import { resolveEffectiveShiftTimes } from "@/lib/work-schedule";
import {
  DEVICE_COOKIE_NAME,
  evaluateAndBindEmployeeDevice,
  extractDeviceInfo,
} from "@/lib/device-server";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "OUTSOURCING") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const cookieDeviceId = request.cookies.get(DEVICE_COOKIE_NAME)?.value;
    const deviceInfo = extractDeviceInfo(body, cookieDeviceId);
    const type = body.type as
      | "CHECK_IN"
      | "CHECK_OUT"
      | "DINAS_CHECK_IN"
      | "LEAVE"
      | "LIBUR";
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    const photoDataUrl = String(body.photoDataUrl ?? "");
    const rawNotes = body.notes ? String(body.notes).trim() : "";
    const isDinasLuar = Boolean(body.isDinasLuar);
    const isWfhRequested = Boolean(body.isWfh);
    const leaveStatus = body.leaveStatus === "SAKIT" ? "SAKIT" : "IZIN";
    const requestedShiftId = body.shiftId ? Number(body.shiftId) : null;

    if (
      type !== "CHECK_IN" &&
      type !== "CHECK_OUT" &&
      type !== "DINAS_CHECK_IN" &&
      type !== "LEAVE" &&
      type !== "LIBUR"
    ) {
      return NextResponse.json(
        { error: "Tipe absensi tidak valid." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return NextResponse.json(
        {
          error:
            "Koordinat GPS wajib aktif agar lokasi tercatat. Pastikan izin lokasi HP aktif.",
        },
        { status: 400 }
      );
    }

    if (type !== "LEAVE" && type !== "LIBUR" && !photoDataUrl) {
      return NextResponse.json(
        { error: "Foto selfie wajib diambil sebelum mengirim absensi." },
        { status: 400 }
      );
    }

    if (type === "LEAVE" && rawNotes.length < 20) {
      return NextResponse.json(
        {
          error:
            "Keterangan izin/sakit wajib diisi dengan jelas minimal 20 karakter.",
        },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      include: {
        site: true,
        shift: true,
        position: {
          include: {
            workSchedules: true,
          },
        },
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

    const now = new Date();
    const todayDate = getTodayDateOnly(now);
    const yesterdayDate = getYesterdayDateOnly(now);
    const wfhScheduledToday = isWfhScheduledToday(user.position?.wfhDays, now);
    const holidayMap = await getResolvedHolidayMapForDates([now]);

    const deviceEval = await evaluateAndBindEmployeeDevice({
      userId: user.id,
      role: user.role,
      device: deviceInfo,
    });

    if (deviceEval.isOwnedByOther) {
      return NextResponse.json(
        {
          error: `Tidak dapat absen! Anda terdeteksi menggunakan perangkat milik ${deviceEval.deviceOwnerName ?? "karyawan lain"}${deviceEval.deviceOwnerNik ? ` (${deviceEval.deviceOwnerNik})` : ""}. Silakan keluar dan gunakan HP Anda sendiri.`,
          isOwnedByOther: true,
        },
        { status: 403 }
      );
    }

    if (type === "LEAVE") {
      const holidayInfo = getPositionHolidayToday(
        user.position?.offDays,
        now,
        user.position?.name,
        holidayMap
      );
      if (holidayInfo.isHoliday) {
        return NextResponse.json(
          {
            error: `Hari ini (${holidayInfo.todayDayName}) merupakan hari libur rutin untuk jabatan ${user.position?.name ?? "Anda"} (${holidayInfo.scheduleLabel}). Anda tidak perlu mengirim izin.`,
            isHoliday: true,
          },
          { status: 400 }
        );
      }

      const existing = await prisma.attendance.findUnique({
        where: {
          userId_date: {
            userId: user.id,
            date: todayDate,
          },
        },
      });

      const canOverwriteAutoAlpha = Boolean(
        existing && existing.status === "ALPHA" && !existing.isManualCorrection
      );

      if (existing && !canOverwriteAutoAlpha) {
        if (
          existing.status === "IZIN" ||
          existing.status === "SAKIT" ||
          existing.status === "CUTI" ||
          existing.status === "LIBUR"
        ) {
          return NextResponse.json(
            { error: `Anda sudah tercatat sedang ${existing.status} pada hari ini.` },
            { status: 400 }
          );
        }
        return NextResponse.json(
          { error: "Anda sudah memiliki catatan absensi pada hari ini." },
          { status: 400 }
        );
      }

      const isSecurity = (user.position?.name ?? "")
        .toLowerCase()
        .includes("security");
      let activeShift = user.shift;
      if (isSecurity && requestedShiftId) {
        const chosenShift = await prisma.shift.findUnique({
          where: { id: requestedShiftId },
        });
        if (chosenShift && chosenShift.name.toLowerCase().includes("security")) {
          activeShift = chosenShift;
        }
      }

      const prefix =
        leaveStatus === "SAKIT" ? "[Sakit - Izin Langsung]" : "[Izin Langsung]";
      const leavePayload = {
        userId: user.id,
        siteId: user.site.id,
        shiftId: activeShift?.id ?? null,
        date: todayDate,
        checkInTime: null,
        checkOutTime: null,
        checkInLat: latitude,
        checkInLng: longitude,
        checkInDistance: distanceMeters,
        isOutsideRadius: isOutside,
        isWfh: false,
        checkInPhoto: null,
        checkInDeviceId: deviceInfo.deviceId || null,
        checkInDeviceName: deviceInfo.deviceName || null,
        isDeviceMismatch: deviceEval.isDeviceMismatch,
        deviceOwnerUserId: deviceEval.deviceOwnerUserId,
        deviceMismatchNote: deviceEval.deviceMismatchNote,
        status: leaveStatus as "IZIN" | "SAKIT",
        notes: `${prefix} ${rawNotes}`,
        isManualCorrection: false,
      };

      const created =
        canOverwriteAutoAlpha && existing
          ? await prisma.attendance.update({
              where: { id: existing.id },
              data: leavePayload,
              include: { site: true, shift: true },
            })
          : await prisma.attendance.create({
              data: leavePayload,
              include: { site: true, shift: true },
            });

      return NextResponse.json({
        success: true,
        message:
          leaveStatus === "SAKIT"
            ? "Status Sakit hari ini berhasil dicatat. Anda tidak perlu absen pulang."
            : "Status Izin hari ini berhasil dicatat. Anda tidak perlu absen pulang.",
        isDeviceMismatch: deviceEval.isDeviceMismatch,
        deviceMismatchNote: deviceEval.deviceMismatchNote,
        attendance: created,
      });
    }

    if (type === "LIBUR") {
      const isSecurity = (user.position?.name ?? "")
        .toLowerCase()
        .includes("security");
      if (!isSecurity) {
        return NextResponse.json(
          {
            error:
              "Opsi Libur mandiri saat absen hanya tersedia untuk jabatan Security.",
          },
          { status: 403 }
        );
      }

      const holidayInfo = getPositionHolidayToday(
        user.position?.offDays,
        now,
        user.position?.name,
        holidayMap
      );
      if (holidayInfo.isHoliday) {
        return NextResponse.json(
          {
            error: `Hari ini (${holidayInfo.todayDayName}) sudah merupakan hari libur rutin (${holidayInfo.scheduleLabel}).`,
            isHoliday: true,
          },
          { status: 400 }
        );
      }

      const existing = await prisma.attendance.findUnique({
        where: {
          userId_date: {
            userId: user.id,
            date: todayDate,
          },
        },
      });

      const canOverwriteAutoAlpha = Boolean(
        existing && existing.status === "ALPHA" && !existing.isManualCorrection
      );

      if (existing && !canOverwriteAutoAlpha) {
        if (
          existing.status === "IZIN" ||
          existing.status === "SAKIT" ||
          existing.status === "CUTI" ||
          existing.status === "LIBUR"
        ) {
          return NextResponse.json(
            { error: `Anda sudah tercatat sedang ${existing.status} pada hari ini.` },
            { status: 400 }
          );
        }
        return NextResponse.json(
          { error: "Anda sudah memiliki catatan absensi pada hari ini." },
          { status: 400 }
        );
      }

      const liburNotes = rawNotes
        ? `[Libur Rolling Security] ${rawNotes}`
        : "[Libur Rolling Security] Jadwal libur bergantian";

      const liburPayload = {
        userId: user.id,
        siteId: user.site.id,
        shiftId: null,
        date: todayDate,
        checkInTime: null,
        checkOutTime: null,
        checkInLat: latitude,
        checkInLng: longitude,
        checkInDistance: distanceMeters,
        isOutsideRadius: isOutside,
        isWfh: false,
        checkInPhoto: null,
        checkInDeviceId: deviceInfo.deviceId || null,
        checkInDeviceName: deviceInfo.deviceName || null,
        isDeviceMismatch: deviceEval.isDeviceMismatch,
        deviceOwnerUserId: deviceEval.deviceOwnerUserId,
        deviceMismatchNote: deviceEval.deviceMismatchNote,
        status: "LIBUR" as const,
        notes: liburNotes,
        isManualCorrection: false,
      };

      const created =
        canOverwriteAutoAlpha && existing
          ? await prisma.attendance.update({
              where: { id: existing.id },
              data: liburPayload,
              include: { site: true, shift: true },
            })
          : await prisma.attendance.create({
              data: liburPayload,
              include: { site: true, shift: true },
            });

      return NextResponse.json({
        success: true,
        message:
          "Jadwal Libur hari ini berhasil dicatat. Selamat beristirahat!",
        isDeviceMismatch: deviceEval.isDeviceMismatch,
        deviceMismatchNote: deviceEval.deviceMismatchNote,
        attendance: created,
      });
    }

    if (type === "CHECK_IN") {
      const holidayInfo = getPositionHolidayToday(
        user.position?.offDays,
        now,
        user.position?.name,
        holidayMap
      );
      if (holidayInfo.isHoliday) {
        return NextResponse.json(
          {
            error: `Hari ini (${holidayInfo.todayDayName}) merupakan hari libur rutin untuk jabatan ${user.position?.name ?? "Anda"} (${holidayInfo.scheduleLabel}). Anda tidak perlu melakukan absensi.`,
            isHoliday: true,
          },
          { status: 400 }
        );
      }

      const isWfhActive = isWfhRequested && wfhScheduledToday;

      if (isOutside && !allowOutside && !isWfhActive) {
        return NextResponse.json(
          {
            error: wfhScheduledToday
              ? `Anda berada di luar radius lokasi ${user.site.name} (${distanceMeters} m). Silakan pilih mode WFH atau mendekat ke lokasi kerja.`
              : `Anda berada di luar radius lokasi ${user.site.name} (${distanceMeters} m dari batas maksimal ${user.site.radiusMeters} m). Silakan mendekat ke lokasi kerja.`,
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

      let notes = rawNotes || null;
      if (notes && isDinasActive && !notes.toLowerCase().startsWith("[dinas]")) {
        notes = `[Dinas] ${notes}`;
      } else if (isWfhActive) {
        notes = notes
          ? notes.toLowerCase().startsWith("[wfh]")
            ? notes
            : `[WFH] ${notes}`
          : "[WFH] Work From Home";
      }

      const existing = await prisma.attendance.findUnique({
        where: {
          userId_date: {
            userId: user.id,
            date: todayDate,
          },
        },
      });

      const canOverwriteAutoAlpha = Boolean(
        existing && existing.status === "ALPHA" && !existing.isManualCorrection
      );

      if (existing && !canOverwriteAutoAlpha) {
        if (
          existing.status === "IZIN" ||
          existing.status === "SAKIT" ||
          existing.status === "CUTI" ||
          existing.status === "LIBUR"
        ) {
          return NextResponse.json(
            {
              error: `Anda tercatat sedang ${existing.status} pada hari ini.`,
            },
            { status: 400 }
          );
        }
        if (existing.status === "ALPHA") {
          return NextResponse.json(
            {
              error: "Anda telah ditandai ALPHA oleh Admin pada hari ini.",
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

      const effectiveInShift = resolveEffectiveShiftTimes(
        activeShift,
        user.position?.workSchedules,
        now
      );
      const late = effectiveInShift
        ? isCheckInLate(
            now,
            effectiveInShift.startTime,
            effectiveInShift.lateToleranceMinutes
          )
        : false;

      const checkInPayload = {
        userId: user.id,
        siteId: user.site.id,
        shiftId: activeShift?.id ?? null,
        date: todayDate,
        checkInTime: now,
        checkInLat: latitude,
        checkInLng: longitude,
        checkInDistance: distanceMeters,
        isOutsideRadius: isOutside || isDinasActive || isWfhActive,
        isWfh: isWfhActive,
        checkInPhoto: photoPath,
        checkInDeviceId: deviceInfo.deviceId || null,
        checkInDeviceName: deviceInfo.deviceName || null,
        isDeviceMismatch: deviceEval.isDeviceMismatch,
        deviceOwnerUserId: deviceEval.deviceOwnerUserId,
        deviceMismatchNote: deviceEval.deviceMismatchNote,
        status: (late ? "TERLAMBAT" : "HADIR") as "TERLAMBAT" | "HADIR",
        notes,
        isManualCorrection: false,
      };

      let created;
      try {
        created =
          canOverwriteAutoAlpha && existing
            ? await prisma.attendance.update({
                where: { id: existing.id },
                data: checkInPayload,
                include: { site: true, shift: true },
              })
            : await prisma.attendance.create({
                data: checkInPayload,
                include: { site: true, shift: true },
              });
      } catch (dbErr) {
        await deleteUploadedFile(photoPath);
        throw dbErr;
      }

      return NextResponse.json({
        success: true,
        message: late
          ? "Absen masuk berhasil (tercatat Terlambat)."
          : "Absen masuk berhasil (Tepat Waktu).",
        isDeviceMismatch: deviceEval.isDeviceMismatch,
        deviceMismatchNote: deviceEval.deviceMismatchNote,
        attendance: created,
      });
    } else if (type === "DINAS_CHECK_IN") {
      const target = await prisma.attendance.findUnique({
        where: {
          userId_date: {
            userId: user.id,
            date: todayDate,
          },
        },
      });

      if (!target || !target.checkInTime) {
        return NextResponse.json(
          {
            error:
              "Anda belum melakukan absen masuk kantor hari ini. Silakan absen masuk terlebih dahulu.",
          },
          { status: 400 }
        );
      }

      if (target.status !== "HADIR" && target.status !== "TERLAMBAT") {
        return NextResponse.json(
          {
            error: `Tidak dapat memulai dinas karena status Anda hari ini adalah ${target.status}.`,
          },
          { status: 400 }
        );
      }

      if (target.dinasStage === "ACTIVE") {
        return NextResponse.json(
          {
            error:
              "Anda sudah sedang dalam mode dinas. Silakan lakukan absen pulang saat jam kerja berakhir.",
          },
          { status: 400 }
        );
      }

      if (target.dinasStage === "COMPLETED") {
        return NextResponse.json(
          {
            error:
              "Absen masuk dinas lanjutan hanya dapat dilakukan maksimal 1 kali dalam sehari.",
          },
          { status: 400 }
        );
      }

      if (!target.checkOutTime) {
        return NextResponse.json(
          {
            error:
              "Silakan lakukan absen pulang sementara terlebih dahulu sebelum memulai absen masuk dinas.",
          },
          { status: 400 }
        );
      }

      if (!rawNotes) {
        return NextResponse.json(
          {
            error:
              "Absen masuk dinas wajib mengisi keterangan tugas atau tujuan dinas.",
          },
          { status: 400 }
        );
      }

      const dinasNote = rawNotes.toLowerCase().startsWith("[dinas]")
        ? rawNotes
        : `[Dinas] ${rawNotes}`;
      const photoPath = await saveBase64Image(
        photoDataUrl,
        "attendances",
        `dinas-in-${user.nik}`
      );

      const mergedNotes = target.notes
        ? `${target.notes} | Dinas: ${dinasNote}`
        : dinasNote;

      const mergedMismatchNote = deviceEval.isDeviceMismatch
        ? target.deviceMismatchNote
          ? target.deviceMismatchNote === deviceEval.deviceMismatchNote
            ? target.deviceMismatchNote
            : `${target.deviceMismatchNote} | Dinas: ${deviceEval.deviceMismatchNote}`
          : deviceEval.deviceMismatchNote
        : target.deviceMismatchNote;

      let updated;
      try {
        updated = await prisma.attendance.update({
          where: { id: target.id },
          data: {
            dinasStage: "ACTIVE",
            allowOutsideCheckOut: true,
            isOutsideRadius: target.isOutsideRadius || isOutside,
            midCheckOutTime: target.checkOutTime,
            midCheckOutLat: target.checkOutLat,
            midCheckOutLng: target.checkOutLng,
            midCheckOutDistance: target.checkOutDistance,
            midCheckOutPhoto: target.checkOutPhoto,
            midCheckOutNotes: target.notes,
            dinasCheckInTime: now,
            dinasCheckInLat: latitude,
            dinasCheckInLng: longitude,
            dinasCheckInDistance: distanceMeters,
            dinasCheckInPhoto: photoPath,
            dinasCheckInNotes: dinasNote,
            checkOutTime: null,
            checkOutLat: null,
            checkOutLng: null,
            checkOutDistance: null,
            checkOutPhoto: null,
            checkOutDeviceId: null,
            checkOutDeviceName: null,
            isDeviceMismatch:
              target.isDeviceMismatch || deviceEval.isDeviceMismatch,
            deviceOwnerUserId:
              deviceEval.deviceOwnerUserId ?? target.deviceOwnerUserId,
            deviceMismatchNote: mergedMismatchNote,
            notes: mergedNotes,
          },
          include: { site: true, shift: true },
        });
      } catch (dbErr) {
        await deleteUploadedFile(photoPath);
        throw dbErr;
      }

      return NextResponse.json({
        success: true,
        message:
          "Absen masuk dinas berhasil! Jam masuk awal Anda tetap terjaga dan nanti Anda dapat absen pulang dari lokasi dinas.",
        isDeviceMismatch: target.isDeviceMismatch || deviceEval.isDeviceMismatch,
        deviceMismatchNote: mergedMismatchNote,
        attendance: updated,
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

      const existingLogbook = await prisma.attendanceLogbook.findUnique({
        where: { attendanceId: target.id },
        select: { id: true },
      });
      if (!existingLogbook) {
        return NextResponse.json(
          {
            error:
              "Anda wajib mengisi Logbook pekerjaan hari ini terlebih dahulu sebelum melakukan absen pulang.",
            requireLogbook: true,
          },
          { status: 400 }
        );
      }

      const isWfhActive =
        isWfhRequested && (wfhScheduledToday || target.isWfh);
      const isDinasLanjutanActive = target.dinasStage === "ACTIVE";
      const canBypassRadius =
        allowOutside ||
        isWfhActive ||
        isDinasLanjutanActive ||
        target.allowOutsideCheckOut;

      if (isOutside && !canBypassRadius) {
        return NextResponse.json(
          {
            error: wfhScheduledToday
              ? `Anda berada di luar radius lokasi ${user.site.name} (${distanceMeters} m). Silakan pilih mode WFH atau mendekat ke lokasi kerja.`
              : `Anda berada di luar radius lokasi ${user.site.name} (${distanceMeters} m dari batas maksimal ${user.site.radiusMeters} m). Jika sudah terlanjur berangkat dinas, hubungi Admin untuk membuka izin absen pulang luar area.`,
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

      let outNotes = rawNotes || null;
      if (
        outNotes &&
        (isDinasActive || isDinasLanjutanActive) &&
        !outNotes.toLowerCase().startsWith("[dinas]")
      ) {
        outNotes = `[Dinas] ${outNotes}`;
      } else if (
        outNotes &&
        isWfhActive &&
        !outNotes.toLowerCase().startsWith("[wfh]")
      ) {
        outNotes = `[WFH] ${outNotes}`;
      }

      const photoPath = await saveBase64Image(
        photoDataUrl,
        "attendances",
        `out-${user.nik}`
      );

      const mergedNotes = outNotes
        ? target.notes
          ? `${target.notes} | Pulang: ${outNotes}`
          : `Pulang: ${outNotes}`
        : target.notes;

      const mergedMismatchNote = deviceEval.isDeviceMismatch
        ? target.deviceMismatchNote
          ? target.deviceMismatchNote === deviceEval.deviceMismatchNote
            ? target.deviceMismatchNote
            : `${target.deviceMismatchNote} | Pulang: ${deviceEval.deviceMismatchNote}`
          : deviceEval.deviceMismatchNote
        : target.deviceMismatchNote;

      let updated;
      try {
        updated = await prisma.attendance.update({
          where: { id: target.id },
          data: {
            dinasStage: isDinasLanjutanActive
              ? "COMPLETED"
              : target.dinasStage,
            checkOutTime: now,
            checkOutLat: latitude,
            checkOutLng: longitude,
            checkOutDistance: distanceMeters,
            isOutsideRadius:
              target.isOutsideRadius || isOutside || isDinasActive || isWfhActive,
            isWfh: target.isWfh || isWfhActive,
            checkOutPhoto: photoPath,
            checkOutDeviceId: deviceInfo.deviceId || null,
            checkOutDeviceName: deviceInfo.deviceName || null,
            isDeviceMismatch:
              target.isDeviceMismatch || deviceEval.isDeviceMismatch,
            deviceOwnerUserId:
              deviceEval.deviceOwnerUserId ?? target.deviceOwnerUserId,
            deviceMismatchNote: mergedMismatchNote,
            notes: mergedNotes,
          },
          include: { site: true, shift: true },
        });
      } catch (dbErr) {
        await deleteUploadedFile(photoPath);
        throw dbErr;
      }

      return NextResponse.json({
        success: true,
        message: isDinasLanjutanActive
          ? "Absen pulang dinas berhasil dicatat! Jam masuk awal dan pulang akhir telah tersimpan."
          : "Absen pulang berhasil dicatat. Terima kasih atas kerja Anda hari ini!",
        isDeviceMismatch: target.isDeviceMismatch || deviceEval.isDeviceMismatch,
        deviceMismatchNote: mergedMismatchNote,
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
