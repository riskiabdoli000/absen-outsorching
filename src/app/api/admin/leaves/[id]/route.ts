import { NextResponse } from "next/server";
import { AttendanceStatus } from "@prisma/client";
import { requireAdminOrEksekutif } from "@/lib/admin-guard";
import { getResolvedHolidayMapForDates } from "@/lib/holiday-sync";
import { prisma } from "@/lib/prisma";
import { parseWfhDays } from "@/lib/wfh";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminOrEksekutif();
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
      include: {
        user: {
          select: {
            siteId: true,
            shiftId: true,
            position: {
              select: {
                name: true,
                offDays: true,
              },
            },
          },
        },
      },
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

      const generatedNote = `${leave.type}: ${leave.reason}`;

      // Jika disetujui dan user memiliki site, catat di tabel attendances tiap hari kerja
      if (status === "APPROVED" && leave.user.siteId) {
        const holidayMap = await getResolvedHolidayMapForDates([
          leave.startDate,
          leave.endDate,
        ]);
        const mappedStatus: AttendanceStatus = leave.type;
        const positionOffDays = parseWfhDays(leave.user.position?.offDays);
        const isSecurity = (leave.user.position?.name ?? "")
          .toLowerCase()
          .includes("security");
        const current = new Date(leave.startDate);
        const end = new Date(leave.endDate);

        while (current <= end) {
          const dayDate = new Date(current);
          const dateStr = dayDate.toISOString().slice(0, 10);
          const dow = dayDate.getUTCDay();
          const isHolidayOrOffDay =
            (!isSecurity && Boolean(holidayMap[dateStr])) ||
            positionOffDays.includes(dow);

          if (!isHolidayOrOffDay) {
            const existingAtt = await tx.attendance.findUnique({
              where: {
                userId_date: {
                  userId: leave.userId,
                  date: dayDate,
                },
              },
              select: {
                id: true,
                status: true,
              },
            });

            // Jangan menimpa catatan hadir / terlambat karyawan yang sudah masuk
            if (
              existingAtt &&
              existingAtt.status !== "HADIR" &&
              existingAtt.status !== "TERLAMBAT"
            ) {
              await tx.attendance.update({
                where: { id: existingAtt.id },
                data: {
                  status: mappedStatus,
                  notes: generatedNote,
                },
              });
            } else if (!existingAtt) {
              await tx.attendance.create({
                data: {
                  userId: leave.userId,
                  siteId: leave.user.siteId,
                  shiftId: leave.user.shiftId,
                  date: dayDate,
                  status: mappedStatus,
                  notes: generatedNote,
                },
              });
            }
          }

          current.setUTCDate(current.getUTCDate() + 1);
        }
      } else if (status === "REJECTED" && leave.status === "APPROVED") {
        // Bersihkan record izin sintetis jika pengajuan yang sebelumnya disetujui dibatalkan/ditolak
        await tx.attendance.deleteMany({
          where: {
            userId: leave.userId,
            date: {
              gte: leave.startDate,
              lte: leave.endDate,
            },
            status: leave.type,
            checkInTime: null,
            notes: generatedNote,
          },
        });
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
