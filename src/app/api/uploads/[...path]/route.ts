import { readFile } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { UPLOAD_ROOT } from "@/lib/upload";

export const runtime = "nodejs";

const MIME_MAP: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await context.params;
  if (!Array.isArray(segments) || segments.length !== 2) {
    return NextResponse.json({ error: "File tidak ditemukan." }, { status: 404 });
  }

  const [folder, fileName] = segments;
  if (
    folder !== "attendances" &&
    folder !== "leaves" &&
    folder !== "avatars" &&
    folder !== "branding" &&
    folder !== "logbooks"
  ) {
    return NextResponse.json({ error: "Folder tidak valid." }, { status: 404 });
  }

  if (!/^[a-zA-Z0-9._-]+$/.test(fileName)) {
    return NextResponse.json({ error: "Nama file tidak valid." }, { status: 400 });
  }

  const ext = path.extname(fileName).toLowerCase();
  const contentType = MIME_MAP[ext];
  if (!contentType) {
    return NextResponse.json({ error: "Tipe file tidak diizinkan." }, { status: 403 });
  }

  // Gambar branding (Welcome/Login) bersifat publik; lainnya wajib login
  if (folder !== "branding") {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (
      session.role !== "ADMIN" &&
      session.role !== "EKSEKUTIF" &&
      folder !== "avatars"
    ) {
      const relSuffix = `/uploads/${folder}/${fileName}`;
      if (folder === "attendances") {
        const ownAttendance = await prisma.attendance.findFirst({
          where: {
            userId: session.userId,
            OR: [
              { checkInPhoto: { endsWith: relSuffix } },
              { checkOutPhoto: { endsWith: relSuffix } },
              { midCheckOutPhoto: { endsWith: relSuffix } },
              { dinasCheckInPhoto: { endsWith: relSuffix } },
            ],
          },
          select: { id: true },
        });
        if (!ownAttendance) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
      } else if (folder === "logbooks") {
        const ownLogbookPhoto = await prisma.attendanceLogbookPhoto.findFirst({
          where: {
            fileUrl: { endsWith: relSuffix },
            logbook: { userId: session.userId },
          },
          select: { id: true },
        });
        if (!ownLogbookPhoto) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
      } else {
        const ownLeave = await prisma.leaveRequest.findFirst({
          where: {
            userId: session.userId,
            attachmentUrl: { endsWith: relSuffix },
          },
          select: { id: true },
        });
        if (!ownLeave) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
      }
    }
  }

  const resolvedRoot = path.resolve(UPLOAD_ROOT);
  const fullPath = path.resolve(resolvedRoot, folder, fileName);
  if (!fullPath.startsWith(resolvedRoot + path.sep)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  try {
    const buffer = await readFile(fullPath);
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "File tidak ditemukan." }, { status: 404 });
  }
}
