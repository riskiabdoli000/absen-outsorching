import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseValidDateOnly } from "@/lib/time";
import { deleteUploadedFile, saveUploadedFile } from "@/lib/upload";

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "OUTSOURCING") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const leaves = await prisma.leaveRequest.findMany({
    where: { userId: session.userId },
    orderBy: { createdAt: "desc" },
    include: {
      reviewedBy: { select: { name: true } },
    },
  });

  return NextResponse.json({ leaves });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "OUTSOURCING") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const type = String(formData.get("type") ?? "").toUpperCase();
    const startDateStr = String(formData.get("startDate") ?? "");
    const endDateStr = String(formData.get("endDate") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    const attachment = formData.get("attachment");

    if (type !== "IZIN" && type !== "SAKIT" && type !== "CUTI") {
      return NextResponse.json(
        { error: "Jenis pengajuan harus IZIN, SAKIT, atau CUTI." },
        { status: 400 }
      );
    }

    if (!startDateStr || !endDateStr || !reason) {
      return NextResponse.json(
        { error: "Tanggal mulai, tanggal selesai, dan alasan wajib diisi." },
        { status: 400 }
      );
    }

    const startDate = parseValidDateOnly(startDateStr);
    const endDate = parseValidDateOnly(endDateStr);
    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: "Format tanggal mulai atau tanggal selesai tidak valid." },
        { status: 400 }
      );
    }
    if (endDate < startDate) {
      return NextResponse.json(
        { error: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai." },
        { status: 400 }
      );
    }

    let attachmentUrl: string | null = null;
    if (attachment instanceof File && attachment.size > 0) {
      attachmentUrl = await saveUploadedFile(
        attachment,
        "leaves",
        `leave-${session.nik}`
      );
    }

    let created;
    try {
      created = await prisma.leaveRequest.create({
        data: {
          userId: session.userId,
          type,
          startDate,
          endDate,
          reason,
          attachmentUrl,
        },
      });
    } catch (dbErr) {
      await deleteUploadedFile(attachmentUrl);
      throw dbErr;
    }

    return NextResponse.json({
      success: true,
      message: "Pengajuan berhasil dikirim dan menunggu persetujuan Admin.",
      leave: created,
    });
  } catch (error) {
    console.error("Create leave error:", error);
    const message =
      error instanceof Error ? error.message : "Gagal mengirim pengajuan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
