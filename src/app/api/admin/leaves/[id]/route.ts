import { NextResponse } from "next/server";
import { AttendanceStatus } from "@prisma/client";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const leaveId = Number(id);
  if (!Number.isInteger(leaveId)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const status = body.status as "APPROVED" | "REJECTED";
    const reviewNote = body.reviewNote ? String(body.reviewNote).trim() : null;

    if (status !== "APPROVED" && status !== "REJECTED") {
      return NextResponse.json(
        { error: "Status persetujuan harus APPROVED atau REJECTED." },
        { status: 400 }
      );
    }

    const leave = await prisma.leaveRequest.findUnique({
      where: { id: leaveId },
      include: { user: { select: { siteId: true, shiftId: true } } },
    });

    if (!leave) {
      return NextResponse.json(
        { error: "Pengajuan tidak ditemukan." },
        { status: 404 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const updatedLeave = await tx.leaveRequest.update({
        where: { id: leaveId },
        data: {
          status,
          reviewNote,
          reviewedById: auth.session.userId,
          reviewedAt: new Date(),
        },
      });

      // Jika disetujui dan user memiliki site, otomatis catat di tabel attendances tiap tanggal
      if (status === "APPROVED" && leave.user.siteId) {
        const mappedStatus: AttendanceStatus = leave.type;
        const current = new Date(leave.startDate);
        const end = new Date(leave.endDate);

        while (current <= end) {
          const dayDate = new Date(current);
          await tx.attendance.upsert({
            where: {
              userId_date: {
                userId: leave.userId,
                date: dayDate,
              },
            },
            update: {
              status: mappedStatus,
              notes: `${leave.type}: ${leave.reason}`,
            },
            create: {
              userId: leave.userId,
              siteId: leave.user.siteId,
              shiftId: leave.user.shiftId,
              date: dayDate,
              status: mappedStatus,
              notes: `${leave.type}: ${leave.reason}`,
            },
          });
          current.setUTCDate(current.getUTCDate() + 1);
        }
      }

      return updatedLeave;
    });

    return NextResponse.json({ leave: updated });
  } catch (error) {
    console.error("Review leave error:", error);
    return NextResponse.json(
      { error: "Gagal memproses persetujuan izin." },
      { status: 500 }
    );
  }
}
