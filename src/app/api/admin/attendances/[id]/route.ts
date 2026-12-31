import { NextResponse } from "next/server";
import { AttendanceStatus, Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";
import { parseValidDateTime } from "@/lib/time";
import { deleteUploadedFile } from "@/lib/upload";

const VALID_ATTENDANCE_STATUSES = Object.values(AttendanceStatus) as string[];

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const attId = Number(id);
  if (!Number.isInteger(attId) || attId <= 0) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    const body = await request.json();

    let nextStatus: AttendanceStatus | undefined;
    if (body.status !== undefined) {
      if (
        typeof body.status !== "string" ||
        !VALID_ATTENDANCE_STATUSES.includes(body.status)
      ) {
        return NextResponse.json(
          { error: "Status absensi tidak valid." },
          { status: 400 }
        );
      }
      nextStatus = body.status as AttendanceStatus;
    }

    let nextCheckIn: Date | null | undefined;
    if (body.checkInTime !== undefined) {
      if (body.checkInTime === null || body.checkInTime === "") {
        nextCheckIn = null;
      } else {
        const parsed = parseValidDateTime(body.checkInTime);
        if (!parsed) {
          return NextResponse.json(
            { error: "Format waktu check-in tidak valid." },
            { status: 400 }
          );
        }
        nextCheckIn = parsed;
      }
    }

    let nextCheckOut: Date | null | undefined;
    if (body.checkOutTime !== undefined) {
      if (body.checkOutTime === null || body.checkOutTime === "") {
        nextCheckOut = null;
      } else {
        const parsed = parseValidDateTime(body.checkOutTime);
        if (!parsed) {
          return NextResponse.json(
            { error: "Format waktu check-out tidak valid." },
            { status: 400 }
          );
        }
        nextCheckOut = parsed;
      }
    }

    const hasManualEdit =
      nextStatus !== undefined ||
      body.notes !== undefined ||
      nextCheckIn !== undefined ||
      nextCheckOut !== undefined;

    const allowOutsideCheckOut =
      body.allowOutsideCheckOut !== undefined
        ? Boolean(body.allowOutsideCheckOut)
        : undefined;

    const updated = await prisma.attendance.update({
      where: { id: attId },
      data: {
        status: nextStatus,
        notes:
          body.notes !== undefined
            ? body.notes === null
              ? null
              : String(body.notes)
            : undefined,
        checkInTime: nextCheckIn,
        checkOutTime: nextCheckOut,
        allowOutsideCheckOut,
        ...(hasManualEdit ? { isManualCorrection: true } : {}),
      },
    });

    return NextResponse.json({ attendance: updated });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        { error: "Data absensi tidak ditemukan." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: "Gagal mengoreksi data absensi." },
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
  const attId = Number(id);
  if (!Number.isInteger(attId) || attId <= 0) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    const existing = await prisma.attendance.findUnique({
      where: { id: attId },
      select: {
        checkInPhoto: true,
        checkOutPhoto: true,
        midCheckOutPhoto: true,
        dinasCheckInPhoto: true,
        logbook: {
          select: {
            photos: { select: { fileUrl: true } },
          },
        },
      },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Data absensi tidak ditemukan." },
        { status: 404 }
      );
    }

    await prisma.attendance.delete({ where: { id: attId } });

    const photoUrls = [
      existing.checkInPhoto,
      existing.checkOutPhoto,
      existing.midCheckOutPhoto,
      existing.dinasCheckInPhoto,
      ...(existing.logbook?.photos.map((p) => p.fileUrl) ?? []),
    ];
    for (const url of photoUrls) {
      await deleteUploadedFile(url);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        { error: "Data absensi tidak ditemukan." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: "Gagal menghapus data absensi." },
      { status: 500 }
    );
  }
}
